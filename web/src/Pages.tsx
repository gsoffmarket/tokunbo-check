import { useEffect, useState } from "react";
import { parseReport } from "../../core/report";
import { BUYER_TEST, EVIDENCE, type EvidenceRow } from "./evidence";
import { runCheck, type Check } from "./lookup";
import { VerdictCard } from "./Verdict";

/** Report rebuilds a shared verdict from the VIN and listing in its link. */
export function Report() {
  const report = parseReport(location.pathname, location.search);
  const [check, setCheck] = useState<Check | null>(null);
  const entry = report?.entry ?? "";
  const search = location.search;

  useEffect(() => {
    if (report === null) return;
    let isCurrent = true;
    runCheck(report.entry, report.listing, false).then((result) => {
      if (isCurrent) setCheck(result);
    });
    return () => {
      isCurrent = false;
    };
    // The report is derived from entry and search; re-run only when they change.
  }, [entry, search]);

  return (
    <section className="page">
      <div className="wrap">
        <p className="label">Shared report, checked again just now</p>
        <h1 className="claim" style={{ fontSize: "clamp(32px, 6vw, 56px)" }}>
          Check of VIN <span className="mono">{entry || "missing"}</span>
        </h1>
        {report === null && <p className="lede">This link does not hold a report.</p>}
        {report !== null && check === null && <p className="status-text">Checking this VIN.</p>}
        {check !== null && <VerdictCard check={check} />}
        <p style={{ marginTop: 24 }}>
          <a className="button button-signal" href="/">
            Check another car
          </a>
        </p>
      </div>
    </section>
  );
}

/** Evidence is the full 20-car field test, the buyer test and the misses. */
export function Evidence() {
  return (
    <section className="page">
      <div className="wrap">
        <p className="label">Evidence</p>
        <h1 className="claim" style={{ fontSize: "clamp(32px, 6vw, 64px)" }}>
          How it did on real cars.
        </h1>
        <p className="lede" style={{ marginBottom: 32 }}>
          Each car was checked with its owner's permission. VINs are masked after the 9th character; no names or plates are published.
        </p>
        <Tally />
        <EvidenceTable rows={EVIDENCE} />
        <h2 style={{ margin: "48px 0 12px", fontSize: 28, letterSpacing: "-0.03em" }}>A real buyer's run</h2>
        {BUYER_TEST === null ? (
          <p className="empty-note">The outside buyer's test is published here once it has run.</p>
        ) : (
          <p>
            {BUYER_TEST.firstName} checked a real car in {BUYER_TEST.seconds} seconds. {BUYER_TEST.caught} One thing to change:{" "}
            {BUYER_TEST.wouldChange}
          </p>
        )}
      </div>
    </section>
  );
}

/** Tally is the field test's headline counts. */
export function Tally() {
  if (EVIDENCE.length === 0) return null;
  const count = (match: EvidenceRow["match"]) => EVIDENCE.filter((row) => row.match === match).length;
  const exactReads = EVIDENCE.filter((row) => row.isPhotoReadExact === true).length;
  const photoTried = EVIDENCE.filter((row) => row.isPhotoReadExact !== null).length;
  return (
    <div className="tally">
      <div>
        <strong>{count("full")}</strong>
        <span className="label">decoded fully</span>
      </div>
      <div>
        <strong>{count("partial")}</strong>
        <span className="label">partly</span>
      </div>
      <div>
        <strong>{count("wrong")}</strong>
        <span className="label">wrongly</span>
      </div>
      {photoTried > 0 && (
        <div>
          <strong>
            {exactReads}/{photoTried}
          </strong>
          <span className="label">photo reads exact</span>
        </div>
      )}
    </div>
  );
}

/** EvidenceTable lists field-test rows, misses included. */
export function EvidenceTable({ rows }: { rows: EvidenceRow[] }) {
  if (rows.length === 0) {
    return <p className="empty-note">Field test in progress on 20 December 2026. Each car appears here as it is checked, misses included.</p>;
  }
  return (
    <div className="evidence-table-wrap" tabIndex={0} role="region" aria-label="Field test results">
      <table className="evidence-table">
        <thead>
          <tr>
            <th scope="col">Car</th>
            <th scope="col">VIN</th>
            <th scope="col">Region</th>
            <th scope="col">Owner says</th>
            <th scope="col">Decoded</th>
            <th scope="col">Match</th>
            <th scope="col">Note</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.maskedVin + index}>
              <td className="mono">{index + 1}</td>
              <td className="mono">{row.maskedVin}</td>
              <td>{row.region}</td>
              <td>{row.ownerSays}</td>
              <td>{row.decoded}</td>
              <td>{row.match}</td>
              <td>{row.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
