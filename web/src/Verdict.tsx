import { useEffect, useState } from "react";
import { carName, sellerMessage, whatsappLink, type Language } from "../../core/message";
import type { Recall } from "../../core/nhtsa";
import { reportPath } from "../../core/report";
import type { Level, Status } from "../../core/verdict";
import { region } from "../../core/vin";
import {
  CUSTOMS_LINE,
  CUSTOMS_URL,
  RECALLS_NOTE,
  REGION,
  STATUS_LINE,
  STATUS_WORD,
  findingText,
} from "./copy";
import { fetchRecalls, savedRecalls, type Check } from "./lookup";

type Panel = "recalls" | "message" | null;

type RecallState = { kind: "loading" } | { kind: "none-possible" } | { kind: "failed" } | { kind: "loaded"; recalls: Recall[] };

/** StatusIcon draws the shape that goes with each status word. */
export function StatusIcon({ level }: { level: Level | Status }) {
  const common = { className: "status-icon", viewBox: "0 0 24 24", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 2.2 } as const;
  if (level === "stop") {
    return (
      <svg {...common}>
        <path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z" />
        <path d="M7 12h10" />
      </svg>
    );
  }
  if (level === "caution") {
    return (
      <svg {...common}>
        <path d="M12 3 22 21H2z" />
        <path d="M12 10v5M12 17.5v.5" />
      </svg>
    );
  }
  if (level === "note") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 11v6M12 7v.5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="2" y="2" width="20" height="20" />
      <path d="m6.5 12.5 3.5 3.5 7.5-8" />
    </svg>
  );
}

/** VerdictCard shows the status, facts, reasons, the Customs step and the actions. */
export function VerdictCard({ check, isExhibit = false }: { check: Check; isExhibit?: boolean }) {
  const [panel, setPanel] = useState<Panel>(null);
  const [notice, setNotice] = useState("");
  const recalls = useRecalls(check, isExhibit);
  const { verdict, decoded, vin } = check;
  const shown = vin ?? check.entry;

  const toggle = (next: Exclude<Panel, null>) => setPanel((current) => (current === next ? null : next));
  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(done);
    } catch {
      setNotice("Copy is blocked here. Select the text and copy it by hand.");
    }
  };

  const shareUrl = `${location.origin}${reportPath(check.entry, check.listing)}`;
  const recallCount = recalls.kind === "loaded" ? recalls.recalls.length : null;

  return (
    <article className="verdict" aria-labelledby={isExhibit ? undefined : "verdict-word"} tabIndex={isExhibit ? undefined : -1} id={isExhibit ? undefined : "verdict"}>
      <header className="verdict-head" data-status={verdict.status}>
        <StatusIcon level={verdict.status} />
        <h2 className="verdict-word" id={isExhibit ? undefined : "verdict-word"}>
          {STATUS_WORD[verdict.status]}
        </h2>
        <p className="verdict-line">{STATUS_LINE[verdict.status]}</p>
      </header>

      <div className="verdict-body">
        {!isExhibit && <section>
          <h3 className="label section-label">The car, by its VIN</h3>
          <dl className="facts">
            <dt>VIN</dt>
            <dd className="mono">{shown || "None entered"}</dd>
            {vin !== null && (
              <>
                <dt>Region</dt>
                <dd>{REGION[region(vin)]}</dd>
              </>
            )}
            {decoded?.make && (
              <>
                <dt>Make</dt>
                <dd>{decoded.make}</dd>
              </>
            )}
            {decoded !== null && decoded.make !== null && (
              <>
                <dt>Model</dt>
                <dd>{decoded.model ?? "Not decoded"}</dd>
              </>
            )}
            {decoded?.modelYear && (
              <>
                <dt>Model year</dt>
                <dd>{decoded.modelYear}</dd>
              </>
            )}
            {decoded?.plantCountry && (
              <>
                <dt>Built in</dt>
                <dd>{decoded.plantCountry}</dd>
              </>
            )}
            {decoded?.bodyClass && (
              <>
                <dt>Body</dt>
                <dd>{decoded.bodyClass}</dd>
              </>
            )}
            {decoded?.engine && (
              <>
                <dt>Engine</dt>
                <dd>{decoded.engine}</dd>
              </>
            )}
            {decoded !== null && (
              <>
                <dt>Source</dt>
                <dd>
                  NHTSA vPIC, {check.isSaved ? "saved result for this test VIN" : `read ${check.checkedOn}`}
                </dd>
              </>
            )}
          </dl>
        </section>}

        <section>
          <h3 className="label section-label">What was checked</h3>
          <ul className="reasons">
            {verdict.findings.map((finding) => (
              <li key={finding.code} className="reason" data-level={finding.level}>
                <StatusIcon level={finding.level === "pass" ? "looks-right" : finding.level} />
                <span>{findingText(finding)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="customs" aria-label="Customs check">
          <p>{CUSTOMS_LINE}</p>
          <div className="button-row">
            <a className="button button-ink" href={CUSTOMS_URL} target="_blank" rel="noopener noreferrer">
              Open Customs check<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
            {vin !== null && (
              <button type="button" className="button" onClick={() => copy(vin, "VIN copied. Paste it into the Customs check.")}>
                Copy VIN
              </button>
            )}
          </div>
        </section>

        {!isExhibit && (
          <>
            <div className="verdict-actions">
              <button
                type="button"
                className="button"
                aria-expanded={panel === "recalls"}
                aria-controls="panel-recalls"
                onClick={() => toggle("recalls")}
              >
                {recallCount === null ? "See recalls" : `See ${recallCount} recall${recallCount === 1 ? "" : "s"}`}
              </button>
              <button
                type="button"
                className="button"
                aria-expanded={panel === "message"}
                aria-controls="panel-message"
                onClick={() => toggle("message")}
              >
                Message the seller
              </button>
              <button type="button" className="button" onClick={() => share(shareUrl, check, copy)}>
                Share this report
              </button>
            </div>
            <p className="status-text" role="status">
              {notice}
            </p>
            {panel === "recalls" && <RecallsPanel check={check} state={recalls} />}
            {panel === "message" && <MessagePanel check={check} onCopy={copy} />}
          </>
        )}
      </div>
    </article>
  );
}

function useRecalls(check: Check, isExhibit: boolean): RecallState {
  const [state, setState] = useState<RecallState>({ kind: "loading" });
  const make = check.decoded?.make ?? null;
  const model = check.decoded?.model ?? null;
  const year = check.decoded?.modelYear ?? null;

  useEffect(() => {
    if (isExhibit) return;
    if (make === null || model === null || year === null) {
      setState({ kind: "none-possible" });
      return;
    }
    let isCurrent = true;
    setState({ kind: "loading" });
    const load = check.isSaved ? savedRecalls(make, model, year) : fetchRecalls(make, model, year);
    load.then((recalls) => {
      if (isCurrent) setState(recalls === null ? { kind: "failed" } : { kind: "loaded", recalls });
    });
    return () => {
      isCurrent = false;
    };
  }, [make, model, year, check.isSaved, isExhibit]);

  return state;
}

const RECALLS_SHOWN_FIRST = 5;

function RecallsPanel({ check, state }: { check: Check; state: RecallState }) {
  const [isShowingAll, setIsShowingAll] = useState(false);
  const name = carName({ year: check.decoded?.modelYear ?? null, make: check.decoded?.make ?? null, model: check.decoded?.model ?? null });

  return (
    <section className="panel" id="panel-recalls" aria-live="polite">
      {state.kind === "loading" && <p className="status-text">Looking up recalls for the {name}.</p>}
      {state.kind === "failed" && <p>Recalls could not be loaded right now. Try again in a minute.</p>}
      {state.kind === "none-possible" && (
        <p>
          Recalls are listed by make, model and year. The VIN did not decode all three, so there is nothing reliable to look up. Ask
          a dealer for this car's recall record.
        </p>
      )}
      {state.kind === "loaded" && (
        <>
          <h3>
            {state.recalls.length} recall{state.recalls.length === 1 ? "" : "s"} issued for a {name}
          </h3>
          <p className="lede">{RECALLS_NOTE}</p>
          {check.isSaved && <p className="saved-tag">Saved result for this test VIN.</p>}
          <ol>
            {(isShowingAll ? state.recalls : state.recalls.slice(0, RECALLS_SHOWN_FIRST)).map((recall, index) => (
              <li key={`${recall.campaignNumber}-${index}`} className="recall">
                {recall.isParkIt && <span className="park">Park it: do not drive until repaired</span>}
                {!recall.isParkIt && recall.isParkOutside && <span className="park">Park outside: fire risk</span>}
                <h4>{recall.component}</h4>
                <p>{recall.summary}</p>
                <dl>
                  <div>
                    <dt>Risk </dt>
                    <dd>{recall.consequence}</dd>
                  </div>
                  <div>
                    <dt>Remedy </dt>
                    <dd>{recall.remedy}</dd>
                  </div>
                  <div>
                    <dt>Campaign </dt>
                    <dd className="mono">
                      {recall.campaignNumber}
                      {recall.reportReceived && `, ${recall.reportReceived}`}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
          {!isShowingAll && state.recalls.length > RECALLS_SHOWN_FIRST && (
            <button type="button" className="button" onClick={() => setIsShowingAll(true)}>
              Show all {state.recalls.length} recalls
            </button>
          )}
        </>
      )}
    </section>
  );
}

function MessagePanel({ check, onCopy }: { check: Check; onCopy: (text: string, done: string) => void }) {
  const [language, setLanguage] = useState<Language>("english");
  if (check.vin === null) {
    return (
      <section className="panel" id="panel-message">
        <p>Enter a full 17-character VIN first, so the message names the right car.</p>
      </section>
    );
  }
  const car = {
    year: check.decoded?.modelYear ?? check.listing.year ?? null,
    make: check.decoded?.make ?? check.listing.make ?? null,
    model: check.decoded?.model ?? check.listing.model ?? null,
  };
  const text = sellerMessage(language, check.vin, car);

  return (
    <section className="panel" id="panel-message">
      <h3>Ask for proof before any deposit</h3>
      <div className="toggle" role="group" aria-label="Message language">
        <button type="button" aria-pressed={language === "english"} onClick={() => setLanguage("english")}>
          English
        </button>
        <button type="button" aria-pressed={language === "pidgin"} onClick={() => setLanguage("pidgin")}>
          Pidgin
        </button>
      </div>
      <p className="message-text" lang={language === "pidgin" ? "pcm" : "en"}>
        {text}
      </p>
      <div className="button-row">
        <button type="button" className="button" onClick={() => onCopy(text, "Message copied.")}>
          Copy message
        </button>
        <a className="button button-ink" href={whatsappLink(text)} target="_blank" rel="noopener noreferrer">
          Send on WhatsApp<span className="visually-hidden"> (opens WhatsApp)</span>
        </a>
      </div>
    </section>
  );
}

async function share(url: string, check: Check, copy: (text: string, done: string) => Promise<void>) {
  const text = reportText(check, url);
  if (navigator.share) {
    try {
      await navigator.share({ title: "Tokunbo Check report", text, url });
      return;
    } catch {
      // The user closed the share sheet; fall through to copying.
    }
  }
  await copy(text, "Report copied. Paste it into WhatsApp.");
}

/** reportText is the plain-text report for pasting into a chat. */
export function reportText(check: Check, url: string): string {
  const { decoded, verdict } = check;
  const lines = [
    `Tokunbo Check: ${STATUS_WORD[verdict.status].toUpperCase()}`,
    STATUS_LINE[verdict.status],
    `VIN: ${check.vin ?? check.entry}`,
  ];
  if (decoded?.make) lines.push(`By VIN: ${carName({ year: decoded.modelYear, make: decoded.make, model: decoded.model })}`);
  lines.push(...verdict.findings.filter((finding) => finding.level !== "pass").map((finding) => `- ${findingText(finding)}`));
  lines.push(CUSTOMS_LINE, url);
  return lines.join("\n");
}
