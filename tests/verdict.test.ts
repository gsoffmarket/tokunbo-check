import { describe, expect, test } from "vitest";
import { parseDecode, type Decoded } from "../core/nhtsa";
import { canonicalMake, judge, unreadable, type DecodeOutcome, type Listing } from "../core/verdict";
import { parseVin, type Vin } from "../core/vin";
import hondaDecode from "../fixtures/decode-1HGCM82633A004352.json";
import mistypedDecode from "../fixtures/decode-1HGCM82633A004353.json";
import toyotaDecode from "../fixtures/decode-JTDKB20U577682151.json";
import germanDecode from "../fixtures/decode-WVWZZZ1JZ3W386752.json";

function vin(entry: string): Vin {
  const parsed = parseVin(entry);
  if (!parsed.ok) throw new Error(`parseVin(${entry}) failed`);
  return parsed.vin;
}

function decoded(body: unknown): DecodeOutcome {
  const result = parseDecode(body);
  if (result === null) throw new Error("fixture did not parse");
  return { kind: "decoded", decoded: result };
}

function codes(entry: string, listing: Listing, outcome: DecodeOutcome) {
  return judge(vin(entry), listing, outcome).findings.map((finding) => finding.code);
}

const honda: Decoded = {
  make: "HONDA",
  model: "Accord",
  modelYear: 2003,
  plantCountry: null,
  bodyClass: null,
  driveType: null,
  engine: null,
  errorCode: "0",
  errorText: "",
};

describe("judge on the PRD sample VINs", () => {
  test("valid and matching Honda looks right", () => {
    const verdict = judge(vin("1HGCM82633A004352"), { make: "Honda", model: "Accord", year: 2003 }, decoded(hondaDecode));
    expect(verdict.status).toBe("looks-right");
    expect(verdict.findings.map((finding) => finding.code)).toEqual([
      "check-digit-ok",
      "decode-clean",
      "make-matches",
      "model-matches",
      "year-matches",
    ]);
  });

  test("wrong year is a caution naming both years", () => {
    const verdict = judge(vin("1HGCM82633A004352"), { make: "Honda", model: "Accord", year: 2009 }, decoded(hondaDecode));
    expect(verdict.status).toBe("caution");
    expect(verdict.findings).toContainEqual({ code: "year-differs", level: "caution", decoded: 2003, listed: 2009 });
  });

  test("mistyped North American VIN stops on the check digit", () => {
    const verdict = judge(vin("1HGCM82633A004353"), {}, decoded(mistypedDecode));
    expect(verdict.status).toBe("stop");
    expect(verdict.findings[0]).toEqual({ code: "check-digit-failed", level: "stop", expected: "5", actual: "3" });
  });

  test("Japanese-built Toyota with a matching listing looks right", () => {
    const verdict = judge(vin("JTDKB20U577682151"), { make: "Toyota", model: "Prius", year: 2007 }, decoded(toyotaDecode));
    expect(verdict.status).toBe("looks-right");
  });

  test("German partial decode is a note, not a stop", () => {
    const verdict = judge(vin("WVWZZZ1JZ3W386752"), { make: "VW", model: "Golf", year: 2003 }, decoded(germanDecode));
    expect(verdict.status).toBe("note");
    expect(verdict.findings.map((finding) => finding.code)).toEqual([
      "check-digit-not-used",
      "decode-partial",
      "make-matches",
      "model-not-decoded",
      "year-matches",
    ]);
  });
});

describe("judge without a usable decode", () => {
  test("decode service down still reports the check digit", () => {
    expect(codes("1HGCM82633A004352", {}, { kind: "unavailable" })).toEqual(["check-digit-ok", "decode-unavailable"]);
  });

  test("decode with no make is a note carrying NHTSA's error text", () => {
    const outcome: DecodeOutcome = { kind: "decoded", decoded: { ...honda, make: null, errorText: "11 - Incorrect Model Year" } };
    const verdict = judge(vin("1HGCM82633A004352"), {}, outcome);
    expect(verdict.status).toBe("note");
    expect(verdict.findings[1]).toEqual({ code: "decode-failed", level: "note", errorText: "11 - Incorrect Model Year" });
  });
});

describe("listing comparison", () => {
  const outcome: DecodeOutcome = { kind: "decoded", decoded: honda };
  const run = (listing: Listing) => judge(vin("1HGCM82633A004352"), listing, outcome);

  test("no listing is skipped and noted", () => {
    expect(run({}).findings.at(-1)).toEqual({ code: "listing-skipped", level: "note" });
    expect(run({ make: "  ", model: "" }).status).toBe("note");
  });

  test("different make is a caution", () => {
    expect(run({ make: "Toyota" }).findings.at(-1)).toEqual({
      code: "make-differs",
      level: "caution",
      decoded: "HONDA",
      listed: "Toyota",
    });
  });

  test.each(["Accord", "accord", "ACCORD EX", "Accord-EX"])("model %j matches Accord", (model) => {
    expect(run({ model }).status).toBe("looks-right");
  });

  test("listed model contained in the decoded one also matches", () => {
    const lexus: DecodeOutcome = { kind: "decoded", decoded: { ...honda, make: "LEXUS", model: "RX" } };
    expect(judge(vin("1HGCM82633A004352"), { model: "RX350" }, lexus).status).toBe("looks-right");
  });

  test("different model is a caution", () => {
    expect(run({ model: "Civic" }).status).toBe("caution");
  });

  test.each([
    [2004, "note", "year-off-by-one"],
    [2002, "note", "year-off-by-one"],
    [2005, "caution", "year-differs"],
    [2001, "caution", "year-differs"],
  ])("listing year %i gives %s", (year, status, code) => {
    const verdict = run({ year });
    expect(verdict.status).toBe(status);
    expect(verdict.findings.at(-1)?.code).toBe(code);
  });
});

describe("unreadable", () => {
  test("is always a stop", () => {
    expect(unreadable({ kind: "length", length: 16 }).status).toBe("stop");
  });
});

describe("canonicalMake", () => {
  test.each([
    ["VW", "volkswagen"],
    ["Merc", "mercedesbenz"],
    ["Mercedes", "mercedesbenz"],
    ["Benz", "mercedesbenz"],
    ["MERCEDES-BENZ", "mercedesbenz"],
    ["Chevy", "chevrolet"],
    ["Range Rover", "landrover"],
    ["Land Rover", "landrover"],
    ["Toyota", "toyota"],
  ])("%s is %s", (make, expected) => {
    expect(canonicalMake(make)).toBe(expected);
  });
});
