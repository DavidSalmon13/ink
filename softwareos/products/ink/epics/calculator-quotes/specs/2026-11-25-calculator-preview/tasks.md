# Tasks — Calculator Preview

> Epic: calculator-quotes
> Spec: 2026-11-25-calculator-preview
> Branch: feat/calculator-quotes/additive-pricing
> PR: https://github.com/DavidSalmon13/ink/pull/84 (merged — original) · https://github.com/DavidSalmon13/ink/pull/95 (Aya feedback) · https://github.com/DavidSalmon13/ink/pull/100 (additive recalibration, draft) · https://github.com/DavidSalmon13/ink/pull/103 (design-source pricing)

## Pricing  (PR 1)

- [x] T1 `fixtures/pricing-vectors.json`: regenerate under the **additive** model — seeded Settings (additive `estimateTables` + per-source `designFee`, no `designHourlyRateAgorot`) + `cases` (Aya anchor S+minimal+light+hard=100min→750₪, one per size, the 4 detail levels, shading/placement tiers, the 3 design tiers, round-up-to-50 boundaries, 15-min floor, percent + amount discounts, an override that skips rounding) (AC2) — reopened 2026-12-02
- [x] T2 Failing unit tests `apps/mobile/src/pricing/__tests__/pricing.test.ts`: update to the additive vectors — estimate per item, visitMinutes, base/design(flat)/extras/discount, roundUpTo50, computed/final, nearestCalibration (testing skill, TDD) (AC1, AC2, AC3) — reopened 2026-12-02
- [x] T3 `apps/mobile/src/pricing/` rewrite: `types` (4-level `Detail`; `DesignSource` = ready_sketch|custom_adaptation|original_design; drop `designHours`), `estimate` (additive sum of offsets), `calc` (flat per-source `designFee` + final `roundUpTo50` after discount), new `roundUpTo50.ts`, keep `roundUpTo5`/`calibration` — make T2 pass (AC1, AC3) — reopened 2026-12-02

## Calculator UI  (PR 2)

- [x] T4 `features/calculator/useSettings.ts` (TanStack Query over `getSettings`) + loading/error states wired in the screen (AC7)
- [x] T5 `features/calculator/ItemEditor.tsx` per `Calculator.html` `.item`: size / **4-level** detail / shading / **new design-source** (סקיצה מוכנה / התאמה אישית / עיצוב מקורי) segmented controls, placement chips, **remove the שעות עיצוב field**, estimate field + override + "דומה:" hint; live recompute (AC3, AC4) — reopened 2026-12-02
- [x] T6 `features/calculator/CalculatorScreen.tsx`: multiple items (קעקוע נוסף / remove), "אפשרויות נוספות" (needle stepper, הנחה %/₪, מחיר ידני), `Summary.tsx` card; replace the placeholder in `app/(tabs)/calculator.tsx` (AC4, AC5)
- [x] T7 `features/calculator/copyQuoteText.ts` + "העתקת הצעה" → expo-clipboard + toast "ההצעה הועתקה"; no client, nothing saved, no Save button (AC6)
- [x] T8 Component tests `apps/mobile/__tests__/calculator.test.tsx`: the new 4-level detail + design-source controls update estimate + summary live, flat design fee, round-to-50 total, override skips rounding, similar hint, percent/amount discount, copy-text format (AC4, AC5, AC6) — reopened 2026-12-02

## Verification  (PR 3)

- [~] T9 Screenshots iPhone + iPad vs `Calculator.html` with the new controls (4-level detail, new design-source, no שעות עיצוב); record deviations in the Changelog (AC7) — reopened 2026-12-02
- [~] T10 HUMAN: Aya re-prices 3 real past visits with the **recalibrated** calculator and accepts the results; approves the copy text and the "similar" hint behaviour (AC7) — reopened 2026-12-02
- [~] T11 Run QA against acceptance criteria (qa skill) — reopened 2026-12-02: additive recalibration (AC1/AC2/AC4/AC5), re-run

## Change — Aya feedback  (2026-12-01)

- [x] T12 `features/calculator/item.ts`: add the six hard-tier placement chips (ribs/neck/hands/feet/spine/sternum) with Hebrew labels (confirm wording); they resolve to the `hard` tier via `placementTierOf` — no change to `estimate.ts`/`estimateTables` (AC4)
- [-] T13 `fixtures/pricing-vectors.json`: add a hard-placement case locking the 1.25 multiplier; the pricing unit tests read it (AC2, AC4) (cancelled — the 1.25 placement multiplier no longer exists under the additive model; hard = +30 min is covered by the regenerated T1 fixtures, see Changelog 2026-12-02)
- [x] T14 `features/calculator/ItemEditor.tsx`: "חזרה לאומדן" affordance on the זמן משוער field, shown only when `minutesOverride` is set, dispatching `minutesOverride: null` (AC4)
- [x] T15 `features/calculator/calculatorState.ts` + `CalculatorScreen.tsx`: a `reset` reducer action returning `initCalculatorState()`, invoked by a confirm-guarded "reset all" control; record the no-mockup deviation (AC8)
- [x] T16 Component tests in `__tests__/calculator.test.tsx`: hard placement raises the price, "חזרה לאומדן" reverts an override to the estimate, "reset all" clears items + options back to defaults (AC4, AC8)

## Change — design-source pricing  (2026-12-09)

- [x] T17 `fixtures/pricing-vectors.json` + `src/pricing`: add `designHourlyRateAgorot` to the seed, reshape `designFee` (ready 0 / custom 0 / original 10000), `calc.ts` prices `custom_adaptation` by `designMinutes × designHourlyRateAgorot / 60` (flat otherwise), `types.ts` + `settings.ts` gain `designMinutes` / `designHourlyRateAgorot`; new vectors (90-min 300 ₪, zero, 20-min rounding, original flat 100 ₪) (AC1, AC2) — pricing unit tests green
- [x] T18 `features/calculator/ItemEditor.tsx` + `item.ts`: relabel tiers (רפרנס מוכן / התאמה אישית 200 ₪/שעה / סקיצה מקורית שלי 100 ₪), show a "זמן עבודת עיצוב" minutes field with the live "תוספת למחיר הקעקוע" only for `custom_adaptation`; `item.ts` carries `designMinutes`; quotes round-trip (`quoteInput.ts`/`fromQuote.ts`/`quotes.ts`) (AC4) — 107 mobile tests green
- [ ] T19 HUMAN: Aya confirms the new design-source labels and the time-based "התאמה אישית" pricing on a real quote (AC7)
- [ ] T20 Re-run QA against the updated AC1/AC4 (qa skill) — the 2026-12-09 change marked the prior report stale
