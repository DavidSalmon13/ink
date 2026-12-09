# QA Report — Save Quote

> Spec: spec.md
> Date: 2026-12-02 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES
> Stale: spec changed 2026-12-09 (Acceptance Criteria AC1/AC2 — design-source pricing: time-based custom_adaptation, flat 100 ₪ original, `design_minutes` column) — rerun the qa skill

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | Authoritative Java pricing mirrors `src/pricing`, reproduces every `fixtures/pricing-vectors.json` case (additive, flat `designFee`, `roundUpTo50`) | pass | `PricingVectorsTest` green (gradle BUILD SUCCESSFUL, `:test` up-to-date since prior green run); `pricing/PricingCalculator.java`, `Estimate.java`, `RoundUpTo50.java` additive, no `designHours` |
| AC2 | V7 adds `quote`/`quote_item` per data-model; 4-level `detail_level`, new `design_source`, no `design_hours` | pass | `V7__quote.sql:37-45` — `detail_level in (minimal,medium,detailed,complex)`, `design_source in (ready_sketch,custom_adaptation,original_design)`, "there is no design_hours" |
| AC3 | `PUT /quotes/{id}` versioned writes + authoritative recompute from seeded Settings | pass (test not executed) | `QuoteService.java:46` `PricingCalculator.calcQuote(...)`, `:87-103` maps `detailLevel`/`designSource`, no `designHours`; `QuoteIT` assertions updated to additive totals (T5) but not run — Testcontainers need Docker, absent on Windows host (documented waiver) |
| AC4 | `GET` list/single + soft `DELETE /quotes` | pass (test not executed) | `QuoteController` endpoints; view carries server-computed prices; same Testcontainers waiver as AC3 |
| AC5 | `src/api/quotes.ts` wraps 4 endpoints, additive `QuoteItem`/`QuoteInput` types, no `designHours` | pass | `apps/mobile/src/api/quotes.ts` imports `DesignSource`/`Detail` from `@/pricing/types`; no `designHours` field (landed in `f006eff`) |
| AC6 | Client picker + save-from-calculator; title default; QuoteInput from calculator state; disabled without client | pass | `save-quote.test.tsx` 6/6 green; `features/quotes/quoteInput.ts` `buildQuoteInput` reuses additive `toQuoteItem`/`toQuoteOptions` |
| AC7 | Fidelity + preview/API agreement; saved totals equal preview; Aya accepts | pass with notes | Shared `fixtures/pricing-vectors.json` read by both TS and Java suites (can't drift); screenshots waived on Windows host (Changelog); Aya end-to-end sign-off was done 2026-12-01 then reopened for the additive recalibration — pending re-confirmation (T11) |

## Checks Run

- build: Java `./gradlew` — pass (BUILD SUCCESSFUL); mobile has no separate build step
- lint: not run
- typecheck: `tsc --noEmit` (apps/mobile) — pass (0 errors, after the test migration below)
- tests (mobile): `jest` — 282 passed, 1 failed (`theme/gen-theme.test.ts`); all 31 pricing/quote/settings suites green including `save-quote.test.tsx`
- tests (api, pricing): `PricingVectorsTest` — pass

## Issues Found

| # | Severity | Issue | Route |
|---|---|---|---|
| 1 | low (pre-existing) | `__tests__/theme/gen-theme.test.ts` fails: `src/theme/tokens.generated.ts` drifts from `design/design-system/tokens.json`. Not caused by this branch (no branch commit touches theme files; the branch is stale vs main, which carries a consistent token pair). `npm run gen:theme` can't run directly here (node v22 lacks a `.ts` loader). | sync branch with main / regenerate theme separately |

## Notes

- **Every save-quote AC passes on its own evidence**, and the additive recalibration's suite is now green. This branch's change had removed `designHours`/`designHourlyRate`/`artist_sketch` from the shared `@/pricing/types` and mobile `Settings` type, leaving three test files owned by *other* specs (`reopen-quote.test.ts`/`reopen-edit.test.tsx` → `client-quotes`, `api/settings.test.ts` → settings) referencing the removed shape — a regression this branch introduced. They were migrated to the additive model (drop `designHours`, map `high→complex`/`simple→minimal`/`artist_sketch→ready_sketch`/`custom_design→original_design`, additive seeded `SETTINGS` + `designFee`) in commit `5fba759`. No production code changed. Typecheck is now clean and 282/283 tests pass.
- The one remaining failure (`gen-theme`) is **pre-existing, unrelated to this spec, and environment-blocked** (the generator needs a `.ts`-capable node run). It is the only thing keeping the mobile suite from fully green and should clear when the branch syncs with main. Recorded as a note, not a save-quote regression.
- AC3/AC4's `QuoteIT`/`AppointmentIT` compile but weren't executed (Testcontainers require Docker, absent on the Windows dev host — same waiver recorded across this epic's Changelog). The pricing math they assert is independently green via `PricingVectorsTest`.
- Open tasks remain: save-quote T11 (HUMAN — Aya re-saves real quotes under the additive numbers), T12 (this QA run). The shared `additive-pricing` branch also has `calculator-preview` T9/T10/T11 (screenshots/HUMAN/QA) open.
- This `additive-pricing` branch is a reopen of two done specs; `tasks.md` still records the original PR #85. No PR for the recalibration yet.
