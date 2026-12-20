// Every sentence the app shows. The core returns codes and values; this
// module turns them into words, so wording changes never touch the rules.
// Voice: plain, confident, says what was checked and what to do next.

import type { Finding, Status } from "../../core/verdict";
import type { Region, VinProblem } from "../../core/vin";

export const CUSTOMS_URL = "https://cvms.nigeriatradehub.gov.ng/";
export const REPO_URL = "https://github.com/gsoffmarket/tokunbo-check";

export const STATUS_WORD: Record<Status, string> = {
  stop: "Stop",
  caution: "Caution",
  note: "Note",
  "looks-right": "Looks right",
};

export const STATUS_LINE: Record<Status, string> = {
  stop: "Do not pay yet. This VIN has a problem the seller must answer first.",
  caution: "The VIN does not match what the seller says. Ask why before you pay.",
  note: "Nothing contradicts the listing, but part of it could not be checked.",
  "looks-right": "The VIN is well formed and matches the listing. It does not mean the car is cleared, clean or safe.",
};

export const CUSTOMS_LINE = "Customs duty: not checked here. Run the Customs check before you pay.";

export const REGION: Record<Region, string> = {
  usa: "United States",
  canada: "Canada",
  mexico: "Mexico",
  japan: "Japan",
  korea: "South Korea",
  uk: "United Kingdom",
  "france-or-spain": "France or Spain",
  germany: "Germany",
  italy: "Italy",
  unmapped: "Not mapped",
};

/** problemText explains why an entry is not a VIN. */
export function problemText(problem: VinProblem): string {
  if (problem.kind === "chassis-number") {
    return "This looks like a Japanese chassis number. This tool needs the 17-character VIN, usually on the windscreen base or the door jamb.";
  }
  if (problem.kind === "length") {
    return `A VIN has 17 characters. This one has ${problem.length}.`;
  }
  const letters = problem.invalid.join(", ");
  return problem.invalid.some((char) => "IOQ".includes(char))
    ? `VINs never use I, O or Q, so ${letters} is a misread. O is usually 0, I is usually 1.`
    : `A VIN uses only A to Z and 0 to 9. Remove ${letters}.`;
}

/** findingText is the one line shown for a finding in the reasons list. */
export function findingText(finding: Finding): string {
  switch (finding.code) {
    case "vin-unreadable":
      return problemText(finding.problem);
    case "check-digit-ok":
      return "Check digit (position 9) is correct.";
    case "check-digit-failed":
      return `This VIN fails its own check digit: position 9 should be ${finding.expected}, it is ${finding.actual}. It is mistyped or not genuine.`;
    case "check-digit-not-used":
      return "Check digit does not calculate, but makers in this region do not always use it, so it cannot judge this VIN.";
    case "decode-clean":
      return "NHTSA decoded the make, model and year.";
    case "decode-partial":
      return "NHTSA identified the make and year but not the model. Compare the door-jamb sticker and the papers.";
    case "decode-failed":
      return `NHTSA could not decode this VIN: ${finding.errorText}`;
    case "decode-unavailable":
      return "Live decode is unavailable right now, so only the local checks ran. Try again in a minute.";
    case "listing-skipped":
      return "No listing given, so nothing was compared. Add what the seller claims.";
    case "make-matches":
      return `Make matches: ${finding.make}.`;
    case "make-differs":
      return `VIN says ${finding.decoded}, listing says ${finding.listed}.`;
    case "model-matches":
      return `Model matches: ${finding.model}.`;
    case "model-differs":
      return `VIN says ${finding.decoded}, listing says ${finding.listed}.`;
    case "model-not-decoded":
      return `Model not decoded, so "${finding.listed}" could not be compared.`;
    case "year-matches":
      return `Year matches: ${finding.year}.`;
    case "year-off-by-one":
      return `VIN model year is ${finding.decoded}, listing says ${finding.listed}. Sellers often quote the registration year, ask which it is.`;
    case "year-differs":
      return `VIN says ${finding.decoded}, listing says ${finding.listed}.`;
  }
}

export const RECALLS_NOTE =
  "These are recalls issued for this model year in the US. They are not a record of this car's repair history. Ask the seller or a dealer whether the work was done.";
