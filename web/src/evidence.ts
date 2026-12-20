// The 20-car field test (PRD section 9). Each row is a real car checked with
// the owner's permission. VINs are masked after the 9th character and no
// owner name or plate is kept. Rows are added as cars are checked; nothing
// here is estimated.

/** Match is how the decode compared with what the owner says the car is. */
export type Match = "full" | "partial" | "wrong";

/** EvidenceRow is one real car from the field test. */
export type EvidenceRow = {
  maskedVin: string;
  region: string;
  ownerSays: string;
  decoded: string;
  match: Match;
  isPhotoReadExact: boolean | null;
  note: string;
};

export const EVIDENCE: EvidenceRow[] = [];

/** BUYER_TEST is the outside buyer's run, filled in once it has happened. */
export const BUYER_TEST: { firstName: string; seconds: number; caught: string; wouldChange: string } | null = null;
