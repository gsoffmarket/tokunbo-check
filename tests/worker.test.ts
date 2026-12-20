import { describe, expect, test } from "vitest";
import { handle, type Env, type Upstream } from "../worker/index";
import hondaDecode from "../fixtures/decode-1HGCM82633A004352.json";
import hondaRecalls from "../fixtures/recalls-honda-accord-2003.json";

// NHTSA and the edge cache are the only doubles: everything else is the
// real handler, the real parsers and real Request/Response objects.
function setup(options: { answers?: Record<string, unknown>; isLimited?: boolean; isDown?: boolean } = {}) {
  const requested: string[] = [];
  const store = new Map<string, Response>();
  const upstream: Upstream = {
    async fetch(url) {
      requested.push(url);
      if (options.isDown) throw new TypeError("network down");
      const answer = Object.entries(options.answers ?? {}).find(([prefix]) => url.startsWith(prefix));
      return answer === undefined ? new Response("not found", { status: 404 }) : Response.json(answer[1]);
    },
    cache: {
      async match(key) {
        return store.get(String(key))?.clone();
      },
      async put(key, response) {
        store.set(String(key), response);
      },
    },
  };
  const env: Env = {
    ASSETS: { fetch: async () => new Response("<!doctype html>") },
    LOOKUP_LIMIT: { limit: async () => ({ success: !options.isLimited }) },
  };
  const get = (path: string, method = "GET") => handle(new Request(`https://example.test${path}`, { method }), env, upstream);
  return { get, requested };
}

const DECODE = "https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/1HGCM82633A004352";
const RECALLS = "https://api.nhtsa.gov/recalls/recallsByVehicle?make=honda&model=accord&modelYear=2003";

describe("GET /api/v1/decode", () => {
  test("returns the trimmed decode", async () => {
    const { get } = setup({ answers: { [DECODE]: hondaDecode } });
    const response = await get("/api/v1/decode?vin=1hgcm82633a004352");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ make: "HONDA", model: "Accord", modelYear: 2003 });
  });

  test("serves the second request from cache", async () => {
    const { get, requested } = setup({ answers: { [DECODE]: hondaDecode } });
    await get("/api/v1/decode?vin=1HGCM82633A004352");
    const second = await get("/api/v1/decode?vin=1HGCM82633A004352");
    expect(second.status).toBe(200);
    expect(requested).toHaveLength(1);
  });

  test.each(["", "?vin=1HGCM82633A00435", "?vin=1HGCM8263OA004352", "?vin=../../etc/passwd"])(
    "rejects %j without calling NHTSA",
    async (query) => {
      const { get, requested } = setup();
      const response = await get(`/api/v1/decode${query}`);
      expect(response.status).toBe(400);
      expect(response.headers.get("Content-Type")).toBe("application/problem+json");
      expect(await response.json()).toMatchObject({ code: "invalid-vin" });
      expect(requested).toEqual([]);
    },
  );

  test("reports NHTSA down as 502 and does not cache it", async () => {
    const down = setup({ isDown: true });
    const response = await down.get("/api/v1/decode?vin=1HGCM82633A004352");
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ code: "upstream-unavailable" });
    await down.get("/api/v1/decode?vin=1HGCM82633A004352");
    expect(down.requested).toHaveLength(2);
  });

  test("reports a body that is not a decode as 502", async () => {
    const { get } = setup({ answers: { [DECODE]: { unexpected: true } } });
    expect((await get("/api/v1/decode?vin=1HGCM82633A004352")).status).toBe(502);
  });
});

describe("GET /api/v1/recalls", () => {
  test("returns the parsed recalls", async () => {
    const { get } = setup({ answers: { [RECALLS]: hondaRecalls } });
    const response = await get("/api/v1/recalls?make=HONDA&model=Accord&year=2003");
    expect(response.status).toBe(200);
    expect(await response.json()).toHaveLength(24);
  });

  test.each([
    ["make=&model=Accord&year=2003", "invalid-vehicle"],
    ["make=HONDA&model=Acc%26rd&year=2003", "invalid-vehicle"],
    [`make=${"A".repeat(41)}&model=Accord&year=2003`, "invalid-vehicle"],
    ["make=HONDA&model=Accord&year=1979", "invalid-year"],
    ["make=HONDA&model=Accord&year=2031", "invalid-year"],
    ["make=HONDA&model=Accord&year=2003.5", "invalid-year"],
    ["make=HONDA&model=Accord", "invalid-year"],
  ])("rejects %s as %s", async (query, code) => {
    const { get, requested } = setup();
    const response = await get(`/api/v1/recalls?${query}`);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code });
    expect(requested).toEqual([]);
  });
});

describe("routing and limits", () => {
  test("answers 429 with Retry-After when the IP is over its limit", async () => {
    const { get, requested } = setup({ isLimited: true });
    const response = await get("/api/v1/decode?vin=1HGCM82633A004352");
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("60");
    expect(requested).toEqual([]);
  });

  test("health is not rate limited", async () => {
    expect((await setup({ isLimited: true }).get("/api/v1/health")).status).toBe(200);
  });

  test("rejects other methods", async () => {
    expect((await setup().get("/api/v1/decode?vin=1HGCM82633A004352", "POST")).status).toBe(405);
  });

  test("unknown API routes are 404 problems", async () => {
    expect((await setup().get("/api/v1/nope")).status).toBe(404);
  });

  test("everything else goes to the static assets", async () => {
    expect(await (await setup().get("/r/abc")).text()).toBe("<!doctype html>");
  });
});
