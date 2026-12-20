import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { parseListing } from "../../core/report";
import { parseVin } from "../../core/vin";
import { problemText } from "./copy";
import { runCheck, SAMPLES, type Check, type Sample } from "./lookup";
import { VerdictCard } from "./Verdict";
import { VinPlate } from "./VinPlate";

/** CheckRequest asks the form to fill itself and run, as a sample chip does. */
export type CheckRequest = { sample: Sample; id: number };

/** CheckForm is the VIN plate, the listing fields, the Check button and the verdict. */
export function CheckForm({ request }: { request: CheckRequest | null }) {
  const [entry, setEntry] = useState("");
  const [fields, setFields] = useState({ make: "", model: "", year: "" });
  const [isChecking, setIsChecking] = useState(false);
  const [check, setCheck] = useState<Check | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const latest = useRef(0);
  const ids = { make: useId(), model: useId(), year: useId() };

  const liveError = liveProblem(entry);

  // A newer run supersedes an older one still waiting on the network, so a
  // slow answer never replaces the verdict for what is on screen now.
  async function run(nextEntry: string, nextFields: typeof fields, isSample: boolean) {
    const parsed = parseVin(nextEntry);
    if (!parsed.ok && !isSample) {
      setSubmitError(problemText(parsed.problem));
    } else {
      setSubmitError(null);
    }
    const runId = ++latest.current;
    setIsChecking(true);
    const result = await runCheck(nextEntry, parseListing(nextFields), isSample);
    if (runId !== latest.current) return;
    setIsChecking(false);
    setCheck(result);
    requestAnimationFrame(() => document.getElementById("verdict")?.focus({ preventScroll: false }));
  }

  useEffect(() => {
    if (request === null) return;
    const { listing, entry: sampleEntry } = request.sample;
    const sampleFields = { make: listing.make ?? "", model: listing.model ?? "", year: listing.year === undefined ? "" : String(listing.year) };
    setEntry(sampleEntry);
    setFields(sampleFields);
    void run(sampleEntry, sampleFields, true);
  }, [request]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void run(entry, fields, false);
  };

  return (
    <>
      <form className="check-form" onSubmit={onSubmit} noValidate>
        <VinPlate value={entry} onChange={setEntry} isChecking={isChecking} error={liveError ?? submitError} />
        <div className="listing">
          <fieldset>
            <legend className="label" style={{ gridColumn: "1 / -1" }}>
              What the seller says (recommended)
            </legend>
            <div className="field">
              <label htmlFor={ids.make}>Make</label>
              <input id={ids.make} value={fields.make} maxLength={40} autoComplete="off" placeholder="e.g. Toyota" onChange={(event) => setFields({ ...fields, make: event.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={ids.model}>Model</label>
              <input id={ids.model} value={fields.model} maxLength={40} autoComplete="off" placeholder="e.g. Camry" onChange={(event) => setFields({ ...fields, model: event.target.value })} />
            </div>
            <div className="field field-year">
              <label htmlFor={ids.year}>Year</label>
              <input
                id={ids.year}
                value={fields.year}
                inputMode="numeric"
                maxLength={4}
                autoComplete="off"
                placeholder="e.g. 2012"
                onChange={(event) => setFields({ ...fields, year: event.target.value.replace(/\D/g, "") })}
              />
            </div>
          </fieldset>
        </div>
        <div className="form-actions">
          <button type="submit" className="button button-signal" disabled={isChecking}>
            {isChecking ? "Checking" : "Check"}
          </button>
          <span className="label">Free. No sign-up. Nothing is saved.</span>
        </div>
      </form>
      {check !== null && !isChecking && <VerdictCard key={latest.current} check={check} />}
    </>
  );
}

/** SampleChips lists the five public test VINs; each fills the form and runs it. */
export function SampleChips({ onPick }: { onPick: (sample: Sample) => void }) {
  return (
    <ul className="samples" aria-label="Test VINs">
      {SAMPLES.map((sample) => (
        <li key={sample.label}>
          <button type="button" className="chip" onClick={() => onPick(sample)}>
            {sample.label}
            <span className="mono">test VIN</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

// Characters outside the VIN alphabet are flagged while typing; length is
// only judged on submit, so a half-typed VIN is not an error.
function liveProblem(entry: string): string | null {
  const invalid = [...new Set([...entry].filter((char) => char !== "-" && !/[A-HJ-NPR-Z0-9]/.test(char)))];
  return invalid.length === 0 ? null : problemText({ kind: "characters", invalid });
}
