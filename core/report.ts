// A shareable report is a link that carries its own inputs: /r/<VIN> with
// the listing in the query. Opening it re-runs the check, so nothing is
// stored on a server and the link cannot claim a result the data does not
// support. The query is untrusted, so it is parsed with the same limits
// the API applies.

import type { Listing } from "./verdict";

const NAME_LENGTH_MAX = 40;
const YEAR_MIN = 1980;
const YEAR_MAX = 2030;

/** ListingFields is the listing as typed into the form or read from a link. */
export type ListingFields = { make: string; model: string; year: string };

/** parseListing keeps the fields that are present and within limits. */
export function parseListing(fields: ListingFields): Listing {
  const listing: Listing = {};
  const make = fields.make.trim();
  const model = fields.model.trim();
  const year = Number(fields.year.trim());
  if (make !== "" && make.length <= NAME_LENGTH_MAX) listing.make = make;
  if (model !== "" && model.length <= NAME_LENGTH_MAX) listing.model = model;
  if (fields.year.trim() !== "" && Number.isInteger(year) && year >= YEAR_MIN && year <= YEAR_MAX) listing.year = year;
  return listing;
}

/** reportPath builds the share link path for an entry and its listing. */
export function reportPath(entry: string, listing: Listing): string {
  const query = new URLSearchParams();
  if (listing.make !== undefined) query.set("make", listing.make);
  if (listing.model !== undefined) query.set("model", listing.model);
  if (listing.year !== undefined) query.set("year", String(listing.year));
  const search = query.toString();
  return `/r/${encodeURIComponent(entry)}${search === "" ? "" : `?${search}`}`;
}

/** parseReport reads a share link back, or null if the path is not a report. */
export function parseReport(pathname: string, search: string): { entry: string; listing: Listing } | null {
  const match = /^\/r\/([^/]{1,40})\/?$/.exec(pathname);
  if (match === null) return null;
  let entry: string;
  try {
    entry = decodeURIComponent(match[1]!);
  } catch {
    return null;
  }
  const query = new URLSearchParams(search);
  const listing = parseListing({ make: query.get("make") ?? "", model: query.get("model") ?? "", year: query.get("year") ?? "" });
  return { entry, listing };
}
