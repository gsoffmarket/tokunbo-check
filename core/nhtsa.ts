// Parsers for NHTSA's vPIC decode and Recalls responses. Both are
// untrusted input: every field is checked for type and trimmed, and an
// empty string becomes null so the UI never shows a blank as a value.
// Field names were confirmed against live responses on 20 Dec 2026.

/** Decoded is the part of a vPIC decode the verdict and the report use. */
export type Decoded = {
  make: string | null;
  model: string | null;
  modelYear: number | null;
  plantCountry: string | null;
  bodyClass: string | null;
  driveType: string | null;
  engine: string | null;
  errorCode: string;
  errorText: string;
};

/** Recall is one manufacturer recall campaign for a model year. */
export type Recall = {
  campaignNumber: string;
  component: string;
  summary: string;
  consequence: string;
  remedy: string;
  reportReceived: string | null;
  isParkIt: boolean;
  isParkOutside: boolean;
};

/** parseDecode reads a DecodeVinValues response, or returns null if it is not one. */
export function parseDecode(body: unknown): Decoded | null {
  const first = firstResult(body, "Results");
  if (first === null) return null;
  const engineModel = text(first.EngineModel);
  const displacement = text(first.DisplacementL);
  return {
    make: text(first.Make),
    model: text(first.Model),
    modelYear: year(first.ModelYear),
    plantCountry: text(first.PlantCountry),
    bodyClass: text(first.BodyClass),
    driveType: text(first.DriveType),
    engine: engineModel ?? (displacement === null ? null : `${Number(displacement).toFixed(1)} L`),
    errorCode: text(first.ErrorCode) ?? "",
    errorText: text(first.ErrorText) ?? "",
  };
}

/** parseRecalls reads a recallsByVehicle response, park warnings first. */
export function parseRecalls(body: unknown): Recall[] | null {
  if (!isRecord(body) || !Array.isArray(body.results)) return null;
  const recalls = body.results.filter(isRecord).map((raw) => ({
    campaignNumber: text(raw.NHTSACampaignNumber) ?? "",
    component: text(raw.Component) ?? "",
    summary: text(raw.Summary) ?? "",
    consequence: text(raw.Consequence) ?? "",
    remedy: text(raw.Remedy) ?? "",
    reportReceived: isoDate(raw.ReportReceivedDate),
    isParkIt: flag(raw.parkIt),
    isParkOutside: flag(raw.parkOutSide),
  }));
  const urgency = (recall: Recall) => (recall.isParkIt ? 0 : recall.isParkOutside ? 1 : 2);
  return recalls.sort((a, b) => urgency(a) - urgency(b));
}

function firstResult(body: unknown, key: string): Record<string, unknown> | null {
  if (!isRecord(body)) return null;
  const results = body[key];
  if (!Array.isArray(results) || !isRecord(results[0])) return null;
  return results[0];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function year(value: unknown): number | null {
  const raw = text(value);
  if (raw === null || !/^\d{4}$/.test(raw)) return null;
  return Number(raw);
}

// The Recalls API sends booleans as JSON booleans or as "True"/"False",
// depending on the endpoint and the record.
function flag(value: unknown): boolean {
  return value === true || value === "True" || value === "true";
}

// ReportReceivedDate arrives as dd/mm/yyyy.
function isoDate(value: unknown): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text(value) ?? "");
  if (match === null) return null;
  const [, day, month, fullYear] = match;
  return `${fullYear}-${month}-${day}`;
}
