# Design: Chassis Plate

Tokunbo Check is used on a phone, standing at a car lot in daylight, in the
minutes before a deposit. The design has to read under glare on a cheap
Android screen, show one obvious action, and look trustworthy without
looking like a bank or a government body.

## Direction

A spec sheet, not a dashboard: warm paper, ink rules, square corners, no
shadows, very little colour. The VIN field is drawn as a stamped chassis
plate of 17 cells, because the buyer is copying characters off a metal
plate on the car. Position 9, the check digit, has a heavier rule.

References (Refero Styles):

- teenage engineering, https://styles.refero.design/style/aecf9dda-5cba-4dc7-9e73-59b65d895cdf:
  ruled bands, 0 px radii, no shadows, near-monochrome palette.
- Brex, https://styles.refero.design/style/b58d92f6-68a8-4358-8fc9-6ea58e6d483b:
  one accent reserved for the primary action.

## Tokens

Contrast is measured with the WCAG 2.x formula against `--paper` unless
noted. Text needs 4.5:1; borders of controls need 3:1.

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--paper` | `#f6f5f0` | Page background | |
| `--plate` | `#ecebe4` | Plate, hover, quoted message | |
| `--ink` | `#121210` | Text, rules, dark buttons | 17.2:1 |
| `--ink-muted` | `#5f5e58` | Labels, input borders | 6.0:1 |
| `--hairline` | `#d9d8d1` | Decorative row rules only | 1.3:1 (not used for meaning) |
| `--signal` | `#1f3fd8` | The Check button, focus ring | 7.0:1; paper on it 7.0:1 |
| `--stop` | `#9e3b30` | STOP band and icon | 6.2:1; paper on it 6.2:1 |
| `--caution` | `#7d5a14` | CAUTION band and icon | 5.8:1; paper on it 5.8:1 |
| `--note` | `#4f5a66` | NOTE band and icon | 6.4:1; paper on it 6.4:1 |
| `--looks-right` | `#3d6b4c` | LOOKS RIGHT band and icon | 5.7:1; paper on it 5.7:1 |
| Footer muted | `#c9c8c0` on `--ink` | Footer text | 11.2:1 |

Type: Inter Tight (display and body), JetBrains Mono (labels, VIN, figures,
status words). Both OFL, self-hosted so no third-party font request is made
on mobile data. Display: weight 650, letter-spacing -0.045em, line-height 0.95.

## Decisions

- **One accent, one meaning.** `--signal` marks only the Check action and the
  focus ring. The Customs hand-off uses an ink button: it is important but it
  leaves the site, so it must not compete with Check.
- **Status is never colour alone.** Every verdict carries a word (STOP,
  CAUTION, NOTE, LOOKS RIGHT) and a distinct shape (octagon, triangle,
  circle, square tick).
- **The plate is one real input.** The 17 cells only draw what an invisible
  input holds, so typing, pasting, autofill and screen readers behave
  natively. The input is 16 px so iOS does not zoom on focus.
- **Light canvas.** The product is used outdoors in daylight; a dark theme
  would wash out under glare.
- **Motion.** The verdict arrives once (180 ms, 8 px rise). The plate scans
  only while a check runs. Both stop under `prefers-reduced-motion`.
- **Landing sections are one screen each**, ruled off with a 2 px ink line.
  The example verdict in the risk section is the real engine run on a saved
  NHTSA response, not a drawing.
