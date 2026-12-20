// The verdict: every check that ran, and the overall status they add up
// to. Plain rules, no model. The design keeps each finding as a code plus
// the values the UI needs, so the copy lives with the UI and the rules
// can be tested without matching sentences.
//
// Status, first match wins: any stop, then any caution, then any note,
// otherwise looks-right. Looks-right only means the VIN is well formed and
// matches the listing; it never means the car is cleared.

import type { Decoded } from "./nhtsa";
import { expectedCheckDigit, isCheckDigitRequired, type Vin, type VinProblem } from "./vin";

/** Level is how much one finding should worry the buyer. */
export type Level = "pass" | "note" | "caution" | "stop";

/** Status is the single word at the top of the verdict card. */
export type Status = "stop" | "caution" | "note" | "looks-right";

/** Listing is what the seller claims; every field is optional. */
export type Listing = { make?: string; model?: string; year?: number };

/** Finding is the result of one check, with what the UI needs to explain it. */
export type Finding =
  | { code: "vin-unreadable"; level: "stop"; problem: VinProblem }
  | { code: "check-digit-ok"; level: "pass" }
  | { code: "check-digit-failed"; level: "stop"; expected: string; actual: string }
  | { code: "check-digit-not-used"; level: "note" }
  | { code: "decode-clean"; level: "pass" }
  | { code: "decode-partial"; level: "note" }
  | { code: "decode-failed"; level: "note"; errorText: string }
  | { code: "decode-unavailable"; level: "note" }
  | { code: "listing-skipped"; level: "note" }
  | { code: "make-matches"; level: "pass"; make: string }
  | { code: "make-differs"; level: "caution"; decoded: string; listed: string }
  | { code: "model-matches"; level: "pass"; model: string }
  | { code: "model-differs"; level: "caution"; decoded: string; listed: string }
  | { code: "model-not-decoded"; level: "note"; listed: string }
  | { code: "year-matches"; level: "pass"; year: number }
  | { code: "year-off-by-one"; level: "note"; decoded: number; listed: number }
  | { code: "year-differs"; level: "caution"; decoded: number; listed: number };

/** Verdict is the overall status and the findings behind it, in check order. */
export type Verdict = { status: Status; findings: Finding[] };

/** DecodeOutcome is what the shell got back from vPIC, or that it could not ask. */
export type DecodeOutcome = { kind: "decoded"; decoded: Decoded } | { kind: "unavailable" };

// Keys and values are normalised (see normaliseName). Range Rover is a Land
// Rover model, but Nigerian listings often give it as the make.
const MAKE_ALIASES: Record<string, string> = {
  vw: "volkswagen",
  merc: "mercedesbenz",
  mercedes: "mercedesbenz",
  benz: "mercedesbenz",
  chevy: "chevrolet",
  rangerover: "landrover",
};

/** normaliseName lower-cases and strips everything but letters and digits. */
export function normaliseName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** canonicalMake normalises a make and resolves common aliases. */
export function canonicalMake(make: string): string {
  const normalised = normaliseName(make);
  return MAKE_ALIASES[normalised] ?? normalised;
}

/** unreadable is the verdict for an entry that parseVin rejected. */
export function unreadable(problem: VinProblem): Verdict {
  return verdictOf([{ code: "vin-unreadable", level: "stop", problem }]);
}

/** judge runs every check for a parsed VIN and returns the verdict. */
export function judge(vin: Vin, listing: Listing, outcome: DecodeOutcome): Verdict {
  const findings: Finding[] = [checkDigitFinding(vin)];
  if (outcome.kind === "unavailable") {
    findings.push({ code: "decode-unavailable", level: "note" });
    return verdictOf(findings);
  }
  const { decoded } = outcome;
  if (decoded.make === null) {
    findings.push({ code: "decode-failed", level: "note", errorText: decoded.errorText });
    return verdictOf(findings);
  }
  findings.push(decoded.model === null ? { code: "decode-partial", level: "note" } : { code: "decode-clean", level: "pass" });
  findings.push(...compareListing(decoded, listing));
  return verdictOf(findings);
}

function checkDigitFinding(vin: Vin): Finding {
  const expected = expectedCheckDigit(vin);
  const actual = vin.charAt(8);
  if (expected === actual) return { code: "check-digit-ok", level: "pass" };
  if (!isCheckDigitRequired(vin)) return { code: "check-digit-not-used", level: "note" };
  return { code: "check-digit-failed", level: "stop", expected, actual };
}

// compareListing checks the seller's claims against a decode that has a make.
function compareListing(decoded: Decoded, listing: Listing): Finding[] {
  const listedMake = listing.make?.trim() ?? "";
  const listedModel = listing.model?.trim() ?? "";
  if (listedMake === "" && listedModel === "" && listing.year === undefined) {
    return [{ code: "listing-skipped", level: "note" }];
  }
  const findings: Finding[] = [];
  if (listedMake !== "" && decoded.make !== null) {
    findings.push(
      canonicalMake(listedMake) === canonicalMake(decoded.make)
        ? { code: "make-matches", level: "pass", make: decoded.make }
        : { code: "make-differs", level: "caution", decoded: decoded.make, listed: listedMake },
    );
  }
  if (listedModel !== "") {
    findings.push(modelFinding(decoded.model, listedModel));
  }
  if (listing.year !== undefined && decoded.modelYear !== null) {
    findings.push(yearFinding(decoded.modelYear, listing.year));
  }
  return findings;
}

// Listings name models loosely ("RX350" for a decoded "RX", "Camry LE" for
// "Camry"), so either name containing the other counts as a match.
function modelFinding(decodedModel: string | null, listedModel: string): Finding {
  if (decodedModel === null) return { code: "model-not-decoded", level: "note", listed: listedModel };
  const decoded = normaliseName(decodedModel);
  const listed = normaliseName(listedModel);
  const isMatch = decoded !== "" && listed !== "" && (decoded.includes(listed) || listed.includes(decoded));
  return isMatch
    ? { code: "model-matches", level: "pass", model: decodedModel }
    : { code: "model-differs", level: "caution", decoded: decodedModel, listed: listedModel };
}

// Sellers often quote the first registration year, which can be a year
// after the model year, so off-by-one is a note rather than a caution.
function yearFinding(decoded: number, listed: number): Finding {
  const gap = Math.abs(decoded - listed);
  if (gap === 0) return { code: "year-matches", level: "pass", year: decoded };
  if (gap === 1) return { code: "year-off-by-one", level: "note", decoded, listed };
  return { code: "year-differs", level: "caution", decoded, listed };
}

function verdictOf(findings: Finding[]): Verdict {
  const levels = new Set(findings.map((finding) => finding.level));
  const status: Status = levels.has("stop")
    ? "stop"
    : levels.has("caution")
      ? "caution"
      : levels.has("note")
        ? "note"
        : "looks-right";
  return { status, findings };
}
