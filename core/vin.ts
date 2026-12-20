// VIN parsing and the checks that need no network: length, characters,
// check digit and region. The rules follow ISO 3779 and 49 CFR 565.15,
// which defines the North American check digit.

/** Vin is a 17-character, upper-case VIN made only of allowed characters. */
export type Vin = string & { readonly __vin: unique symbol };

/** VinProblem says why an entry could not be read as a VIN. */
export type VinProblem =
  | { kind: "length"; length: number }
  | { kind: "characters"; invalid: string[] }
  | { kind: "chassis-number" };

/** Region is the place the first character assigns the VIN to. */
export type Region =
  | "usa"
  | "canada"
  | "mexico"
  | "japan"
  | "korea"
  | "uk"
  | "france-or-spain"
  | "germany"
  | "italy"
  | "unmapped";

const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;

// Japanese domestic cars carry a frame number such as "ZVW30-1234567"
// instead of a 17-character VIN. Buyers type it into VIN fields often.
const CHASSIS_NUMBER_PATTERN = /^[A-Z0-9]{3,8}-[0-9]{5,8}$/;

/** normaliseVinEntry upper-cases an entry and drops spaces, as people type. */
export function normaliseVinEntry(entry: string): string {
  return entry.toUpperCase().replace(/\s+/g, "");
}

/** parseVin turns user input into a Vin, or the reason it is not one. */
export function parseVin(entry: string): { ok: true; vin: Vin } | { ok: false; problem: VinProblem } {
  const candidate = normaliseVinEntry(entry);
  if (CHASSIS_NUMBER_PATTERN.test(candidate)) {
    return { ok: false, problem: { kind: "chassis-number" } };
  }
  if (candidate.length !== 17) {
    return { ok: false, problem: { kind: "length", length: candidate.length } };
  }
  if (!VIN_PATTERN.test(candidate)) {
    const invalid = [...new Set([...candidate].filter((char) => !/[A-HJ-NPR-Z0-9]/.test(char)))];
    return { ok: false, problem: { kind: "characters", invalid } };
  }
  return { ok: true, vin: candidate as Vin };
}

const TRANSLITERATION: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};

const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2] as const;

/** expectedCheckDigit computes position 9 by the 49 CFR 565.15 method. */
export function expectedCheckDigit(vin: Vin): string {
  let sum = 0;
  for (let position = 0; position < 17; position++) {
    const char = vin.charAt(position);
    const value = /[0-9]/.test(char) ? Number(char) : TRANSLITERATION[char];
    if (value === undefined) throw new Error(`expectedCheckDigit: ${char} passed parseVin but has no value`);
    sum += value * WEIGHTS[position]!;
  }
  const remainder = sum % 11;
  return remainder === 10 ? "X" : String(remainder);
}

/** isCheckDigitRequired reports whether the VIN's region must use the check digit. */
export function isCheckDigitRequired(vin: Vin): boolean {
  return /^[1-5]/.test(vin);
}

/** region maps the first character to a place, for display only. */
export function region(vin: Vin): Region {
  const first = vin.charAt(0);
  if ("145".includes(first)) return "usa";
  if (first === "2") return "canada";
  if (first === "3") return "mexico";
  if (first === "J") return "japan";
  if (first === "K") return "korea";
  if (first === "S") return "uk";
  if (first === "V") return "france-or-spain";
  if (first === "W") return "germany";
  if (first === "Z") return "italy";
  return "unmapped";
}
