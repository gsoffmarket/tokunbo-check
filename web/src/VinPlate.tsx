import { useId, useState } from "react";
import { normaliseVinEntry } from "../../core/vin";

const CELL_COUNT = 17;
const ENTRY_LENGTH_MAX = 24;
const ALLOWED = /[A-HJ-NPR-Z0-9]/;

type Props = {
  value: string;
  onChange: (value: string) => void;
  isChecking: boolean;
  error: string | null;
};

/** VinPlate is the VIN field drawn as a stamped chassis plate of 17 cells. */
export function VinPlate({ value, onChange, isChecking, error }: Props) {
  const inputId = useId();
  const errorId = useId();
  const [caret, setCaret] = useState<number | null>(null);
  const chars = [...value];
  const hasInvalid = chars.some((char) => char !== "-" && !ALLOWED.test(char));

  return (
    <div>
      <div className={`plate${isChecking ? " plate-checking" : ""}`}>
        <div className="plate-head">
          <label htmlFor={inputId} className="label">
            VIN, 17 characters
          </label>
          <span className="label" aria-hidden="true">
            {Math.min(chars.length, 99)}/17
          </span>
        </div>
        <div className="plate-cells">
          {Array.from({ length: CELL_COUNT }, (_, index) => {
            const char = chars[index] ?? "";
            const classes = ["cell"];
            if (index === 8) classes.push("cell-check");
            if (caret === index) classes.push("cell-active");
            if (char !== "" && !ALLOWED.test(char)) classes.push("cell-invalid");
            return (
              <span key={index} className={classes.join(" ")} aria-hidden="true">
                {char}
              </span>
            );
          })}
          <input
            id={inputId}
            className="plate-input"
            value={value}
            maxLength={ENTRY_LENGTH_MAX}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            enterKeyHint="go"
            aria-invalid={hasInvalid || error !== null}
            aria-describedby={error === null ? undefined : errorId}
            onChange={(event) => {
              onChange(normaliseVinEntry(event.target.value));
              setCaret(Math.min(event.target.selectionStart ?? 0, CELL_COUNT - 1));
            }}
            onSelect={(event) => setCaret(Math.min(event.currentTarget.selectionStart ?? 0, CELL_COUNT - 1))}
            onFocus={(event) => setCaret(Math.min(event.currentTarget.value.length, CELL_COUNT - 1))}
            onBlur={() => setCaret(null)}
          />
        </div>
        <div className="plate-foot" aria-hidden="true">
          <span className="label">1</span>
          <span className="label">9 is the check digit</span>
          <span className="label">17</span>
        </div>
      </div>
      {error !== null && (
        <p id={errorId} className="plate-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
