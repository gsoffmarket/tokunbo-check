import { describe, expect, test } from "vitest";
import { carName, sellerMessage, whatsappLink } from "../core/message";
import type { Vin } from "../core/vin";

const VIN = "1HGCM82633A004352" as Vin;
const ACCORD = { year: 2003, make: "HONDA", model: "Accord" };

describe("sellerMessage", () => {
  test.each(["english", "pidgin"] as const)("%s carries the car, the VIN and all three requests", (language) => {
    const message = sellerMessage(language, VIN, ACCORD);
    expect(message).toContain("2003 Honda Accord");
    expect(message).toContain(VIN);
    expect(message).toMatch(/1\).*customs duty.*2\).*clearance papers.*3\).*Customs VIN check/);
  });
});

describe("carName", () => {
  test.each([
    [ACCORD, "2003 Honda Accord"],
    [{ year: 2003, make: "MERCEDES-BENZ", model: "C-Class" }, "2003 Mercedes-Benz C-Class"],
    [{ year: 2007, make: "LAND ROVER", model: null }, "2007 Land Rover"],
    [{ year: null, make: "Toyota", model: "Camry" }, "Toyota Camry"],
    [{ year: null, make: null, model: null }, "car"],
  ])("%j is %s", (car, expected) => {
    expect(carName(car)).toBe(expected);
  });
});

describe("whatsappLink", () => {
  test("encodes the text and names no recipient", () => {
    expect(whatsappLink("Hi & bye: 1)")).toBe("https://wa.me/?text=Hi%20%26%20bye%3A%201)");
  });
});
