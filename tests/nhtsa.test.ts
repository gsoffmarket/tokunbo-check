import { describe, expect, test } from "vitest";
import { parseDecode, parseRecalls } from "../core/nhtsa";
import hondaDecode from "../fixtures/decode-1HGCM82633A004352.json";
import germanDecode from "../fixtures/decode-WVWZZZ1JZ3W386752.json";
import hondaRecalls from "../fixtures/recalls-honda-accord-2003.json";

describe("parseDecode", () => {
  test("reads a clean decode", () => {
    expect(parseDecode(hondaDecode)).toEqual({
      make: "HONDA",
      model: "Accord",
      modelYear: 2003,
      plantCountry: "UNITED STATES (USA)",
      bodyClass: "Coupe",
      driveType: null,
      engine: "J30A4",
      errorCode: "0",
      errorText: "0 - VIN decoded clean. Check Digit (9th position) is correct",
    });
  });

  test("keeps the model null on the partial German decode", () => {
    const decoded = parseDecode(germanDecode);
    expect(decoded).toMatchObject({ make: "VOLKSWAGEN", model: null, modelYear: 2003, plantCountry: "GERMANY" });
    expect(decoded?.errorCode).toBe("1,5,14,400");
  });

  test("falls back to displacement when there is no engine model", () => {
    const body = { Results: [{ Make: "X", DisplacementL: "2.998832712", EngineModel: "" }] };
    expect(parseDecode(body)?.engine).toBe("3.0 L");
  });

  test.each([null, "text", {}, { Results: [] }, { Results: ["x"] }])("returns null for %j", (body) => {
    expect(parseDecode(body)).toBeNull();
  });

  test("ignores fields of the wrong type", () => {
    expect(parseDecode({ Results: [{ Make: 42, ModelYear: "20x3" }] })).toMatchObject({ make: null, modelYear: null });
  });
});

describe("parseRecalls", () => {
  test("reads all 24 Honda recalls with dates as ISO", () => {
    const recalls = parseRecalls(hondaRecalls);
    expect(recalls).toHaveLength(24);
    expect(recalls?.find((recall) => recall.campaignNumber === "19V182000")?.reportReceived).toBe("2019-03-06");
  });

  test("puts park warnings first", () => {
    const body = {
      results: [
        { NHTSACampaignNumber: "A", parkIt: false },
        { NHTSACampaignNumber: "B", parkOutSide: "True" },
        { NHTSACampaignNumber: "C", parkIt: true },
      ],
    };
    expect(parseRecalls(body)?.map((recall) => recall.campaignNumber)).toEqual(["C", "B", "A"]);
  });

  test("returns null when results is missing", () => {
    expect(parseRecalls({ Count: 0 })).toBeNull();
  });
});
