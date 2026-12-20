// The Worker serves the built web app from static assets and a small JSON
// API under /api/v1. It proxies NHTSA rather than letting the browser call
// it, so the app does not depend on NHTSA's CORS headers, answers are
// cached at the edge for a day, and one IP cannot drain the upstream.
// Nothing is stored or logged per VIN.
//
// I/O arrives through Upstream so tests can stand in for NHTSA and the
// cache, the two boundaries this code does not control.

import { parseDecode, parseRecalls } from "../core/nhtsa";
import { parseVin } from "../core/vin";

/** Env is the bindings wrangler.jsonc declares. */
export type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  LOOKUP_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> };
};

/** Upstream is the outside world the API reads from. */
export type Upstream = {
  fetch(url: string, init: { signal: AbortSignal }): Promise<Response>;
  cache: Pick<Cache, "match" | "put">;
};

const UPSTREAM_TIMEOUT_MS = 8_000;
const CACHE_SECONDS = 86_400;
const MODEL_YEAR_MIN = 1980;
const MODEL_YEAR_MAX = 2030;
const NAME_PATTERN = /^[A-Za-z0-9 -]{1,40}$/;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const upstream: Upstream = { fetch: (url, init) => fetch(url, init), cache: await caches.open("nhtsa") };
    const response = await handle(request, env, upstream);
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/api/")) {
      console.log(JSON.stringify({ route: pathname, status: response.status, ray: request.headers.get("cf-ray") }));
    }
    return response;
  },
};

/** handle routes one request; it is the Worker minus the platform wiring. */
export async function handle(request: Request, env: Env, upstream: Upstream): Promise<Response> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
  if (request.method !== "GET") return problem(405, "method-not-allowed", "Only GET is supported");
  if (url.pathname === "/api/v1/health") return json({ ok: true }, "no-store");

  const client = request.headers.get("cf-connecting-ip") ?? "unknown";
  const { success } = await env.LOOKUP_LIMIT.limit({ key: client });
  if (!success) return problem(429, "rate-limited", "Too many checks, wait a minute and try again", { "Retry-After": "60" });

  if (url.pathname === "/api/v1/decode") return decode(url, upstream);
  if (url.pathname === "/api/v1/recalls") return recalls(url, upstream);
  return problem(404, "not-found", "No such route");
}

async function decode(url: URL, upstream: Upstream): Promise<Response> {
  const parsed = parseVin(url.searchParams.get("vin") ?? "");
  if (!parsed.ok) return problem(400, "invalid-vin", "vin must be 17 characters, A to Z without I, O, Q, and 0 to 9");

  const source = `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${parsed.vin}?format=json`;
  return cached(upstream, `https://cache.tokunbo-check/v1/decode/${parsed.vin}`, async () => {
    const body = await fetchJson(upstream, source);
    return body === null ? null : parseDecode(body);
  });
}

async function recalls(url: URL, upstream: Upstream): Promise<Response> {
  const make = url.searchParams.get("make") ?? "";
  const model = url.searchParams.get("model") ?? "";
  const year = Number(url.searchParams.get("year"));
  if (!NAME_PATTERN.test(make) || !NAME_PATTERN.test(model)) {
    return problem(400, "invalid-vehicle", "make and model must be 1 to 40 letters, digits, spaces or hyphens");
  }
  if (!Number.isInteger(year) || year < MODEL_YEAR_MIN || year > MODEL_YEAR_MAX) {
    return problem(400, "invalid-year", `year must be a whole number from ${MODEL_YEAR_MIN} to ${MODEL_YEAR_MAX}`);
  }

  const query = new URLSearchParams({ make: make.toLowerCase(), model: model.toLowerCase(), modelYear: String(year) });
  const source = `https://api.nhtsa.gov/recalls/recallsByVehicle?${query}`;
  return cached(upstream, `https://cache.tokunbo-check/v1/recalls?${query}`, async () => {
    const body = await fetchJson(upstream, source);
    return body === null ? null : parseRecalls(body);
  });
}

// cached serves a stored answer or produces, stores and serves a new one.
// A null answer means NHTSA failed; failures are never cached.
async function cached(upstream: Upstream, key: string, produce: () => Promise<unknown>): Promise<Response> {
  const hit = await upstream.cache.match(key);
  if (hit !== undefined) return hit;
  const answer = await produce();
  if (answer === null) return problem(502, "upstream-unavailable", "NHTSA did not answer, try again shortly");
  const response = json(answer, `public, max-age=${CACHE_SECONDS}`);
  await upstream.cache.put(key, response.clone());
  return response;
}

// fetchJson returns null for every upstream failure: timeout, network
// error, non-2xx status or a body that is not JSON. The caller only needs
// to know whether it has something to parse.
async function fetchJson(upstream: Upstream, source: string): Promise<unknown> {
  try {
    const response = await upstream.fetch(source, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

function json(body: unknown, cacheControl: string): Response {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json", "Cache-Control": cacheControl },
  });
}

// Errors follow RFC 9457. Clients switch on code, never on detail.
function problem(status: number, code: string, detail: string, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ type: "about:blank", status, code, detail }), {
    status,
    headers: { "Content-Type": "application/problem+json", "Cache-Control": "no-store", ...headers },
  });
}
