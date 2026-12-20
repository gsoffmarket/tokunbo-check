// The message a buyer sends the seller before any deposit. The three
// requests are the point: written proof that duty was paid, the clearance
// papers carrying this VIN, and agreement to the official Customs check.
// The Pidgin version must keep the same three requests; it is reviewed by
// a Nigerian reader before release (PRD section 3.2, A5).

import type { Vin } from "./vin";

/** Language is a language the seller message is written in. */
export type Language = "english" | "pidgin";

/** Car is how the message names the car; any part may be unknown. */
export type Car = { year: number | null; make: string | null; model: string | null };

/** sellerMessage writes the message for one car and VIN. */
export function sellerMessage(language: Language, vin: Vin, car: Car): string {
  const name = carName(car);
  if (language === "pidgin") {
    return (
      `Good day. Before I pay any deposit for the ${name}, abeg send me: ` +
      `1) paper wey show say dem don pay all the customs duty, ` +
      `2) copy of the customs clearance papers wey get this VIN: ${vin}, ` +
      `3) make you agree say I go do the Customs VIN check before I pay anything. Thank you.`
    );
  }
  return (
    `Hello. Before I pay a deposit on the ${name}, please send me: ` +
    `1) written confirmation that all customs duty has been paid, ` +
    `2) a copy of the customs clearance papers showing this VIN: ${vin}, ` +
    `3) agreement that I will do the Customs VIN check before any deposit. Thanks.`
  );
}

/** whatsappLink opens WhatsApp with the text ready and no recipient chosen. */
export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** carName joins the known parts, title-casing NHTSA's upper-case makes. */
export function carName(car: Car): string {
  const parts = [car.year === null ? null : String(car.year), car.make && titleCase(car.make), car.model];
  const known = parts.filter((part): part is string => part !== null && part !== "");
  return known.length === 0 ? "car" : known.join(" ");
}

function titleCase(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, separator: string, letter: string) => separator + letter.toUpperCase());
}
