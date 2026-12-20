import { describe, expect, test } from "vitest";
import { parseListing, parseReport, reportPath } from "../core/report";
import type { Vin } from "../core/vin";

const VIN = "1HGCM82633A004352" as Vin;

describe("share link", () => {
  test("round-trips the entry and listing", () => {
    const listing = { make: "Honda", model: "Accord EX", year: 2003 };
    const url = new URL(reportPath(VIN, listing), "https://example.test");
    expect(url.pathname).toBe("/r/1HGCM82633A004352");
    expect(parseReport(url.pathname, url.search)).toEqual({ entry: VIN, listing });
  });

  test("a link with no listing has no query", () => {
    expect(reportPath(VIN, {})).toBe("/r/1HGCM82633A004352");
  });

  test("keeps a bad entry so the report can say why it fails", () => {
    expect(parseReport("/r/1HGCM8263", "")).toEqual({ entry: "1HGCM8263", listing: {} });
  });

  test.each(["/", "/r/", "/r/a/b", `/r/${"A".repeat(41)}`, "/r/%E0%A4%A"])("%s is not a report", (path) => {
    expect(parseReport(path, "")).toBeNull();
  });
});

describe("parseListing", () => {
  test("drops out-of-range and oversized fields", () => {
    expect(parseListing({ make: "A".repeat(41), model: " Camry ", year: "1979" })).toEqual({ model: "Camry" });
    expect(parseListing({ make: "", model: "", year: "2003.5" })).toEqual({});
    expect(parseListing({ make: "Toyota", model: "", year: " 2030 " })).toEqual({ make: "Toyota", year: 2030 });
  });
});
