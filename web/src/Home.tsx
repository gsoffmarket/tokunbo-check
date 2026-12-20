import { useState } from "react";
import { sellerMessage } from "../../core/message";
import { parseDecode } from "../../core/nhtsa";
import { judge } from "../../core/verdict";
import type { Vin } from "../../core/vin";
import hondaDecode from "../../fixtures/decode-1HGCM82633A004352.json";
import { CheckForm, SampleChips, type CheckRequest } from "./CheckForm";
import { CUSTOMS_URL, STATUS_LINE } from "./copy";
import { EvidenceTable, Tally } from "./Pages";
import { EVIDENCE } from "./evidence";
import type { Check, Sample } from "./lookup";
import { StatusIcon, VerdictCard } from "./Verdict";

const SAMPLE_VIN = "1HGCM82633A004352" as Vin;
const EXHIBIT_ROWS = 6;

// The "wrong year" exhibit in the risk section is the real engine run on
// the saved Honda decode, not a drawing of a result.
const hondaDecoded = parseDecode(hondaDecode);
if (hondaDecoded === null) throw new Error("Home: the saved Honda decode no longer parses");
const WRONG_YEAR: Check = {
  entry: SAMPLE_VIN,
  listing: { make: "Honda", model: "Accord", year: 2009 },
  verdict: judge(SAMPLE_VIN, { make: "Honda", model: "Accord", year: 2009 }, { kind: "decoded", decoded: hondaDecoded }),
  vin: SAMPLE_VIN,
  decoded: hondaDecoded,
  isSaved: true,
  checkedOn: "",
};

/** Home is the landing page: the check itself, then five one-screen sections. */
export function Home() {
  const [request, setRequest] = useState<CheckRequest | null>(null);
  const pick = (sample: Sample) => {
    setRequest((current) => ({ sample, id: (current?.id ?? 0) + 1 }));
    document.getElementById("check")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <>
      <section className="screen" id="check" aria-labelledby="hero-claim">
        <div className="wrap hero">
          <div className="screen-head">
            <p className="label">Tokunbo Check</p>
            <h1 className="claim" id="hero-claim">
              Check the car before you pay the deposit.
            </h1>
            <p className="lede">Put in the VIN. See if it is real, if it matches the listing, and what the maker has recalled.</p>
          </div>
          <div className="hero-tool">
            <CheckForm request={request} />
            <div className="hero-samples">
              <p className="label">No VIN to hand? Try a test VIN</p>
              <SampleChips onPick={pick} />
            </div>
          </div>
        </div>
      </section>

      <section className="screen" id="risk" aria-labelledby="risk-claim">
        <div className="wrap split">
          <div className="screen-head">
            <p className="label">01 The risk</p>
            <h2 className="claim" id="risk-claim">
              A car can be taken after you have paid.
            </h2>
            <p className="lede">
              Customs can seize an imported car with unpaid duty from the second buyer.{" "}
              <a href="https://www.legit.ng/business-economy/industry/1743833-buying-tokunbo-car-nigeria-how-unpaid-customs-duty-cost-vehicle/" target="_blank" rel="noopener noreferrer">
                Legit.ng, November 2026
              </a>
            </p>
          </div>
          <div className="exhibit">
            <div className="listing-card">
              <span className="label">The seller's listing</span>
              <strong>2009 Honda Accord, foreign used</strong>
            </div>
            <VerdictCard check={WRONG_YEAR} isExhibit />
          </div>
        </div>
      </section>

      <section className="screen" id="how" aria-labelledby="how-claim">
        <div className="wrap">
          <div className="screen-head">
            <p className="label">02 Three steps</p>
            <h2 className="claim" id="how-claim">
              VIN. Listing. Verdict.
            </h2>
            <p className="lede">Type the VIN, say what the seller claims, read the result.</p>
          </div>
          <ol className="steps">
            <li className="step">
              <div>
                <span className="step-number">1</span>
                <h3>Type the VIN from the plate</h3>
              </div>
              <div className="step-screen" aria-hidden="true">
                <span className="label">VIN, 17 characters</span>
                <div className="mini-cells">
                  {[...SAMPLE_VIN].map((char, index) => (
                    <span key={index}>{char}</span>
                  ))}
                </div>
              </div>
            </li>
            <li className="step">
              <div>
                <span className="step-number">2</span>
                <h3>Add what the seller claims</h3>
              </div>
              <div className="step-screen" aria-hidden="true">
                <span className="label">What the seller says</span>
                <div className="facts" style={{ gridTemplateColumns: "70px 1fr" }}>
                  <dt>Make</dt>
                  <dd>Honda</dd>
                  <dt>Model</dt>
                  <dd>Accord</dd>
                  <dt>Year</dt>
                  <dd>2009</dd>
                </div>
              </div>
            </li>
            <li className="step">
              <div>
                <span className="step-number">3</span>
                <h3>Read the verdict and the reasons</h3>
              </div>
              <div className="step-screen" aria-hidden="true">
                <div className="mini-word" style={{ background: "var(--caution)" }}>
                  <StatusIcon level="caution" />
                  Caution
                </div>
                <span>{STATUS_LINE.caution}</span>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <section className="screen" id="proof" aria-labelledby="proof-claim">
        <div className="wrap">
          <div className="screen-head">
            <p className="label">03 Tested on real cars</p>
            <h2 className="claim" id="proof-claim">
              {EVIDENCE.length === 0 ? "20 real cars, misses published." : `${EVIDENCE.length} real cars. ${EVIDENCE.filter((row) => row.match === "full").length} decoded fully.`}
            </h2>
            <p className="lede">Every car that the free data could not decode is listed, with the reason.</p>
          </div>
          <Tally />
          <EvidenceTable rows={EVIDENCE.slice(0, EXHIBIT_ROWS)} />
          <p style={{ marginTop: 16 }}>
            <a className="button" href="/evidence">
              See all results
            </a>
          </p>
        </div>
      </section>

      <section className="screen" id="customs" aria-labelledby="customs-claim">
        <div className="wrap split">
          <div className="screen-head">
            <p className="label">04 The one check only Customs can do</p>
            <h2 className="claim" id="customs-claim">
              We send you to Customs with the VIN ready.
            </h2>
            <p className="lede">
              Only Customs can say a car is cleared. Tokunbo Check copies the VIN and writes your message to the seller, in English or
              Pidgin.
            </p>
          </div>
          <div className="exhibit">
            <p className="message-text">{sellerMessage("english", SAMPLE_VIN, { year: 2003, make: "HONDA", model: "Accord" })}</p>
            <div className="button-row">
              <a className="button button-ink" href={CUSTOMS_URL} target="_blank" rel="noopener noreferrer">
                Open Customs check<span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="screen" id="try" aria-labelledby="try-claim">
        <div className="wrap">
          <div className="screen-head">
            <p className="label">05 Try it</p>
            <h2 className="claim" id="try-claim">
              Pick a test VIN or use your own.
            </h2>
            <p className="lede">Five public test VINs, each showing a different result. No sign-up, nothing saved.</p>
          </div>
          <SampleChips onPick={pick} />
          <p style={{ marginTop: 24 }}>
            <a className="button button-ink" href="#check">
              Enter your own VIN
            </a>
          </p>
        </div>
      </section>
    </>
  );
}
