// Where decodes and recalls come from: the Worker API for typed VINs, and
// saved NHTSA responses for the sample chips, so a judge's first taps work
// even when NHTSA or the network does not.

import { parseDecode, parseRecalls, type Decoded, type Recall } from "../../core/nhtsa";
import { judge, unreadable, type Listing, type Verdict } from "../../core/verdict";
import { parseVin, type Vin } from "../../core/vin";

const TIMEOUT_MS = 10_000;

/** Sample is a public test VIN shown as a chip; never a private car. */
export type Sample = { label: string; entry: string; listing: Listing };

export const SAMPLES: Sample[] = [
  { label: "Valid and matches", entry: "1HGCM82633A004352", listing: { make: "Honda", model: "Accord", year: 2003 } },
  { label: "Wrong year", entry: "1HGCM82633A004352", listing: { make: "Honda", model: "Accord", year: 2009 } },
  { label: "Mistyped", entry: "1HGCM82633A004353", listing: { make: "Honda", model: "Accord", year: 2003 } },
  { label: "Japanese-built", entry: "JTDKB20U577682151", listing: { make: "Toyota", model: "Prius", year: 2007 } },
  { label: "European, partial", entry: "WVWZZZ1JZ3W386752", listing: { make: "Volkswagen", model: "Golf", year: 2003 } },
];

/** Check is one finished check: the verdict and the data behind it. */
export type Check = {
  entry: string;
  listing: Listing;
  verdict: Verdict;
  vin: Vin | null;
  decoded: Decoded | null;
  isSaved: boolean;
  checkedOn: string;
};

/** runCheck checks an entry live, or from saved data when it is a sample. */
export async function runCheck(entry: string, listing: Listing, isSample: boolean): Promise<Check> {
  const checkedOn = new Date().toISOString().slice(0, 10);
  const parsed = parseVin(entry);
  if (!parsed.ok) {
    return { entry, listing, verdict: unreadable(parsed.problem), vin: null, decoded: null, isSaved: false, checkedOn };
  }
  const decoded = isSample ? await savedDecode(parsed.vin) : await fetchDecode(parsed.vin);
  const verdict = judge(parsed.vin, listing, decoded === null ? { kind: "unavailable" } : { kind: "decoded", decoded });
  return { entry, listing, verdict, vin: parsed.vin, decoded, isSaved: isSample && decoded !== null, checkedOn };
}

// The API answers with the already-parsed shapes from core/nhtsa, built
// from this same code, so the client takes them as typed.

/** fetchDecode asks the API to decode a VIN; null means it could not. */
export async function fetchDecode(vin: Vin): Promise<Decoded | null> {
  return (await getJson(`/api/v1/decode?vin=${vin}`)) as Decoded | null;
}

/** fetchRecalls asks the API for model-year recalls; null means it could not. */
export async function fetchRecalls(make: string, model: string, year: number): Promise<Recall[] | null> {
  const query = new URLSearchParams({ make, model, year: String(year) });
  return (await getJson(`/api/v1/recalls?${query}`)) as Recall[] | null;
}

/** savedDecode returns the stored response for a sample VIN. */
export async function savedDecode(vin: Vin): Promise<Decoded | null> {
  const saved = await import(`../../fixtures/decode-${vin}.json`).catch(() => null);
  return saved === null ? null : parseDecode(saved.default);
}

/** savedRecalls returns the stored recalls for a sample car, or none. */
export async function savedRecalls(make: string, model: string, year: number): Promise<Recall[]> {
  const name = `${make}-${model}-${year}`.toLowerCase();
  if (name === "honda-accord-2003") return parseRecalls((await import("../../fixtures/recalls-honda-accord-2003.json")).default) ?? [];
  if (name === "toyota-prius-2007") return parseRecalls((await import("../../fixtures/recalls-toyota-prius-2007.json")).default) ?? [];
  return [];
}

async function getJson(path: string): Promise<unknown> {
  try {
    const response = await fetch(path, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
