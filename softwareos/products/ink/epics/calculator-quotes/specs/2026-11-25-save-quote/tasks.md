# Tasks — Save Quote

> Epic: calculator-quotes
> Spec: 2026-11-25-save-quote
> Branch: feat/calculator-quotes/additive-pricing
> PR: https://github.com/DavidSalmon13/ink/pull/85 · https://github.com/DavidSalmon13/ink/pull/100 (additive recalibration, draft) · https://github.com/DavidSalmon13/ink/pull/103 (design-source pricing) · https://github.com/DavidSalmon13/ink/pull/112 (hotfix — accept blank item description)

## Schema & pricing  (PR 1)

- [x] T1 `apps/api/src/main/resources/db/migration/V7__quote.sql`: `design_source` enum → `ready_sketch|custom_adaptation|original_design`, `detail_level` enum → 4-level `minimal|medium|detailed|complex` (per data-model.md / AC2), **drop `design_hours`** (setup mode — edit V7 in place, reset dev DB); deleted the now-moot `V8__quote_item_hours_double.sql` (its only job was fixing the removed column's type) (AC2) — reopened 2026-12-02
- [x] T2 Failing Java pricing tests `app/ink/api/pricing/PricingVectorsTest.java` reading the **regenerated** shared `fixtures/pricing-vectors.json` — `roundUpTo5[]`, new `roundUpTo50[]`, `estimateFromProduct[]`, every `cases[]` entry under the additive model (testing skill, TDD) (AC1) — reopened 2026-12-02
- [x] T3 `app.ink.api.pricing`: additive `Estimate` (sum of offsets), flat per-source `designFee`, new `RoundUpTo50` (final step after discount), keep `applyDiscount` round-half-up; drop `designHours`, 4-level `Detail`, new `DesignSource` — make T2 pass (AC1) — reopened 2026-12-02. **Out-of-covers (noted):** `settings/Settings.pricing()` now builds the additive `PricingSettings` (int offset maps + `designFee`; `designHourlyRate` column kept), and `V3__settings.sql` seeds the additive `estimate_tables` + `designFee` — both required so the authoritative recompute matches the preview, neither in this spec's `> Covers:`.

## Quotes API  (PR 2)

- [x] T4 `app.ink.api.quote` entities + repository: drop the `designHours` field, update the `designSource` enum values on `QuoteItem` (AC2, AC4) — reopened 2026-12-02
- [x] T5 `app/ink/api/quote/QuoteIT.java`: update the authoritative-recompute assertions to the additive totals (canonical M/medium item 75→95 min, computed 59750→75000; design/needle/discount case recomputed; two-item visit 145 min); behaviour (versioning, 409, soft delete, client validation) unchanged (testing skill, TDD) (AC3, AC4) — reopened 2026-12-02. Also updated `appointment/AppointmentIT.java` (`artist_sketch`→`ready_sketch`, cross-epic test, no price assertion). **Compiles clean; not executed here — `QuoteIT`/`AppointmentIT` use Testcontainers and no Docker runs on the Windows dev host (same environment waiver as the `screenshots`/IT notes in the Changelog). The pricing math they assert is verified green by `PricingVectorsTest`.**
- [x] T6 `QuoteController` + `QuoteService`: map the new `QuoteInput` (no `designHours`, new `designSource`, 4-level `detailLevel` validation patterns) → pricing input; recompute via the additive `app.ink.api.pricing` — make T5 pass (AC3, AC4) — reopened 2026-12-02

## Save from calculator  (PR 3)

- [x] T7 `apps/mobile/src/api/quotes.ts` + types: update `QuoteItem` / `QuoteInput` to drop `designHours` and use the new `designSource` enum (AC5) — reopened 2026-12-02; source landed in `f006eff` (quotes.ts/fromQuote.ts/quoteInput.ts drop `designHours`, types import the additive `DesignSource`/`Detail` from `@/pricing`)
- [x] T8 `apps/mobile/src/features/quotes/`: build `QuoteInput` from the recalibrated calculator state (new `designSource`, no `designHours`); client picker / save sheet / "שמירת הצעה" otherwise unchanged (AC6, AC7) — reopened 2026-12-02; `buildQuoteInput` reuses the additive `toQuoteItem`/`toQuoteOptions` converters (no local mapping), landed in `f006eff`
- [x] T9 Component tests `apps/mobile/__tests__/save-quote.test.tsx`: `QuoteInput` built from the new calculator state (testing skill) (AC6) — reopened 2026-12-02: seeded `SETTINGS` → additive `estimateTables` (4-level detail + `designFee`, no `designHourlyRate`), asserts `detailLevel: minimal` / `designSource: ready_sketch`; 6/6 green

## Verification  (PR 4)

- [x] T10 Screenshots iPhone + iPad of the client/save block vs `Calculator.html`; fix or record deviations (no `.ipad.html`; hidden "קביעת תור") in the Changelog (AC7)
- [~] T11 HUMAN: Aya saves 1–2 real quotes end-to-end; confirm the saved totals reproduce the **recalibrated** preview numbers and the quote persists under the client (AC7) — reopened 2026-12-02
- [x] T12 Run QA against acceptance criteria (qa skill) — reopened 2026-12-02: additive pricing (AC1/AC2). PASS WITH NOTES (qa-report.md): all ACs pass, additive suite green; migrated 3 out-of-scope test files to the additive model (`5fba759`); one pre-existing unrelated `gen-theme` drift noted

> `fixtures/pricing-vectors.json` (T2) is read and `CalculatorScreen.tsx` (T8) is additively edited, but both are
> owned by `calculator-preview` — recorded in references.md, not claimed in `> Covers:`.

## Change — design-source pricing  (2026-12-09)

- [x] T13 `app.ink.api.pricing`: `PricingSettings` reads `designHourlyRateAgorot`; `PricingCalculator.designFee(item)` prices `custom_adaptation` by `designMinutes × designHourlyRateAgorot / 60` (flat otherwise); `QuoteInput.Item` gains `designMinutes` (AC1) — `PricingVectorsTest` green against the new shared vectors
- [x] T14 Schema + persistence: `V7__quote.sql` adds `design_minutes` (nullable, edited in place — setup mode), `V3__settings.sql` `designFee` reseeded (custom 0 / original 10000); `QuoteItem` entity + `QuoteService` + `QuoteController` DTOs thread `designMinutes` through; `Settings.pricing()` passes `designHourlyRateAgorot` (AC2, AC3) — compiles; `QuoteIT` original-design price updated 200→100 ₪
- [x] T15 `apps/mobile/src/api/quotes.ts` + `features/quotes`: `QuoteItem`/`QuoteItemInput` carry `designMinutes`; `buildQuoteInput`/`fromQuote` round-trip it (AC5, AC6) — `reopen-quote` test covers the custom_adaptation round-trip
- [~] T16 HUMAN: Aya re-saves a התאמה אישית quote end-to-end and confirms the saved total reproduces the preview (AC7)
- [ ] T17 Re-run QA against the updated AC1/AC2 (qa skill) — the 2026-12-09 change marked the prior report stale. `QuoteIT` needs Docker (same env waiver as before)
