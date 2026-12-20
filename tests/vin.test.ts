import { describe, expect, test } from "vitest";
import { expectedCheckDigit, isCheckDigitRequired, parseVin, region, type Vin } from "../core/vin";

function vin(entry: string): Vin {
  const parsed = parseVin(entry);
  if (!parsed.ok) throw new Error(`parseVin(${entry}) = ${JSON.stringify(parsed.problem)}, want a VIN`);
  return parsed.vin;
}

describe("parseVin", () => {
  test("accepts a valid VIN", () => {
    expect(parseVin("1HGCM82633A004352")).toEqual({ ok: true, vin: "1HGCM82633A004352" });
  });

  test("upper-cases and drops spaces", () => {
    expect(parseVin(" 1hgcm8263 3a004352 ")).toEqual({ ok: true, vin: "1HGCM82633A004352" });
  });

  test.each([
    ["1HGCM82633A00435", 16],
    ["1HGCM82633A0043521", 18],
    ["", 0],
  ])("rejects %j as length %i", (entry, length) => {
    expect(parseVin(entry)).toEqual({ ok: false, problem: { kind: "length", length } });
  });

  test("rejects I, O and Q and names them once each", () => {
    expect(parseVin("1HGCM8263OA0O4Q52")).toEqual({
      ok: false,
      problem: { kind: "characters", invalid: ["O", "Q"] },
    });
  });

  test("rejects punctuation", () => {
    expect(parseVin("1HGCM82633A00435.")).toEqual({
      ok: false,
      problem: { kind: "characters", invalid: ["."] },
    });
  });

  test("recognises a Japanese chassis number", () => {
    expect(parseVin("zvw30-1234567")).toEqual({ ok: false, problem: { kind: "chassis-number" } });
  });
});

describe("expectedCheckDigit", () => {
  test.each([
    ["1HGCM82633A004352", "3"],
    ["1HGCM82633A004353", "5"],
    ["JTDKB20U577682151", "5"],
    ["1M8GDM9AXKP042788", "X"],
  ])("%s has check digit %s", (entry, digit) => {
    expect(expectedCheckDigit(vin(entry))).toBe(digit);
  });

  test("disagrees with the German sample, as NHTSA does", () => {
    const german = vin("WVWZZZ1JZ3W386752");
    expect(expectedCheckDigit(german)).not.toBe(german.charAt(8));
  });
});

describe("isCheckDigitRequired", () => {
  test.each([
    ["1HGCM82633A004352", true],
    ["5YJSA1E26HF000001", true],
    ["JTDKB20U577682151", false],
    ["WVWZZZ1JZ3W386752", false],
  ])("%s requires check digit: %s", (entry, required) => {
    expect(isCheckDigitRequired(vin(entry))).toBe(required);
  });
});

describe("region", () => {
  test.each([
    ["1HGCM82633A004352", "usa"],
    ["2T1BURHE0JC000000", "canada"],
    ["3VWFE21C04M000000", "mexico"],
    ["JTDKB20U577682151", "japan"],
    ["KMHCT4AE0GU000000", "korea"],
    ["SALGA2EF0EA000000", "uk"],
    ["VF1RFB00000000000", "france-or-spain"],
    ["WVWZZZ1JZ3W386752", "germany"],
    ["ZFA31200000000000", "italy"],
    ["LSGPC52U06F000000", "unmapped"],
  ])("%s is %s", (entry, expected) => {
    expect(region(vin(entry))).toBe(expected);
  });
});
