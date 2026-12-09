# QA Report — Calculator Preview

> Spec: spec.md
> Date: 2026-12-01 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES
> Stale: spec changed 2026-12-02 (Acceptance Criteria AC1/AC2/AC4/AC5 — additive pricing recalibration) — rerun the qa skill
> Stale: spec changed 2026-12-09 (Acceptance Criteria AC1/AC4 — design-source pricing: time-based התאמה אישית + relabels) — rerun the qa skill

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | Pure, dependency-free `src/pricing` computes minutes + every agorot line (estimate, visit, base, design, extras, subtotal, computed, final) | pass | `src/pricing/__tests__/pricing.test.ts` green; `estimate.ts`, `calc.ts`, `roundUpTo5.ts` take a `Settings` value, no React/network |
| AC2 | `fixtures/pricing-vectors.json` holds seed defaults + `cases` (calibration checks, 1,000 ₪ mockup, float-error, 15-min floor, %/₪ discounts, override, hard-placement ×1.25); unit tests read it | pass | `pricing.test.ts` reads the vectors and passes every case incl. the hard-placement case (T13) |
| AC3 | `nearestCalibration` + English→Hebrew label map renders "דומה: &lt;label&gt; ≈ &lt;n&gt; דק׳" from pre-override minutes | pass | `calculator.test.tsx` "shows the similar hint from the pre-override estimate" → `דומה: ורד ≈ 60 דק׳`; Aya confirmed the nearest-point rule (T10) |
| AC4 | `.item` editor: size/detail/shading/design-source controls, placement chips incl. hard tier, conditional שעות עיצוב, זמן משוער + override + hint + "חזרה לאומדן"; live recompute; add/remove | pass | `calculator.test.tsx` item-editor + "Aya feedback" blocks: live recompute, override+hint, add/remove, hard placement raises price, "חזרה לאומדן" clears override |
| AC5 | "אפשרויות נוספות" (needle stepper, %/₪ discount, מחיר ידני) + summary rows; zero rows hidden; isolated LTR numbers | pass | `calculator.test.tsx` options/summary block: amount + percent discount, manual-price override drive the summary |
| AC6 | "העתקת הצעה" copies itemized Hebrew text + toast "ההצעה הועתקה"; no client, nothing saved | pass | `calculator.test.tsx` copy block asserts exact clipboard string + toast; Aya approved the copy text (T10) |
| AC7 | Tokens-only, logical start/end, light+dark; matches `Calculator.html` iPhone; iPad reuses; loading/error(retry) states; Aya approves + prices 3 real visits | pass | Inspection: `CalculatorScreen.tsx` wires `LoadingState`/`ErrorState`(retry) via `useSettings`; tokens via theme. T9 screenshots — iPhone + iPad parity confirmed. T10 — Aya approved + priced 3 real past visits |
| AC8 | Clearly-labeled, confirm-guarded reset returns the calculator to a fresh single-item state (items, overrides, options) | pass | `calculator.test.tsx` "reset all" test: confirm dialog "לאפס את המחשבון?" then back to one item, estimate 60, discount cleared; `calculatorState.ts` `reset` → `initCalculatorState()` |

## Checks Run

- build: n/a (Expo app — no build step in QA; Metro/EAS not exercised)
- lint: `npx eslint .` — pass (0 errors, 26 `import/first` warnings on test files, pre-existing)
- typecheck: `npx tsc --noEmit` — pass
- tests: `npx jest` — 259 passed, 1 failed, 260 total (the one failure is unrelated — see Notes). Spec-scoped: `npx jest src/pricing __tests__/calculator.test.tsx` — 54 passed, 0 failed

## Issues Found

| # | Severity | Issue | Route |
|---|---|---|---|
| 1 | low | `__tests__/theme/gen-theme.test.ts` fails on a CRLF/line-ending mismatch in `src/theme/tokens.generated.ts` — a Windows line-ending artifact, outside this spec's scope (theme infra), not touched by this work | Separate fix: `npm run gen:theme` + line-ending normalization; owned by foundation/design-system, not this spec |
| 2 | low | `src/pricing/estimate.ts:24-28` JSDoc is now stale — says the hard tier "has no chips yet (spec Out of Scope)", but T12 added the hard chips | Minor cleanup; optional follow-up |

## Notes

- Verdict is **PASS WITH NOTES** rather than PASS only because the full `jest` suite has one failing test — `gen-theme.test.ts` — which is a pre-existing CRLF/line-ending artifact in generated theme tokens, unrelated to the Calculator spec. Every Calculator- and pricing-scoped test passes (54/54), typecheck is clean, and lint has 0 errors. If the line-ending issue were resolved the suite would be fully green.
- All 16 non-cancelled tasks are `[x]`. T9 (screenshot parity, iPhone + iPad) and T10 (Aya approved the copy text, priced 3 real past visits, confirmed the nearest-point "similar" hint) were signed off 2026-12-01 — see the spec Changelog `verification` row.
- The 2026-12-01 Aya-feedback change (hard-tier placement chips, "חזרה לאומדן" clear-override, confirm-guarded "reset all") is fully implemented (T12–T15) and test-covered (T16).
- PR #84 is recorded in `tasks.md`.
