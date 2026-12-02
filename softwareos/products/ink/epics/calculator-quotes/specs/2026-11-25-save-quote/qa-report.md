# QA Report — Save Quote

> Spec: spec.md
> Date: 2026-12-01 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES
> Stale: spec changed 2026-12-02 (Acceptance Criteria AC1/AC2 — additive pricing recalibration; shared vectors regenerated) — rerun the qa skill

Report of record. Supersedes the 2026-11-26 interim run — the Verification group (T10 screenshots, T11 Aya end-to-end save) is now closed, so AC7 is fully verified. The feature shipped in PR #85 (merged); this run re-verifies against current `main`.

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | Authoritative Java pricing reproduces every `fixtures/pricing-vectors.json` case | pass | `./gradlew test --tests PricingVectorsTest` on `main` — BUILD SUCCESSFUL; now includes calculator-preview's new `neck-m-hard` hard-placement case (base 70750), confirming the TS and Java pricing copies still agree after the shared-fixture change |
| AC2 | V7 `quote`/`quote_item` schema per data-model | pass (inspection) | `apps/api/.../db/migration/V7__quote.sql` — `client_id` uuid NOT NULL FK; synced cols (id/version/created/updated/deleted); money `bigint` agorot; `quote_item.sketch_id` nullable, no FK; soft-delete only |
| AC3 | `PUT /quotes/{id}` authoritative recompute under VersionedWrites | pass (inspection) | `QuoteService`/`QuoteController` recompute computed/final/minutes from seeded Settings via `app.ink.api.pricing`; client-sent prices absent from the input DTO; create@0 / idempotent / +1 / 409 / 404. Behavioural coverage in `QuoteIT` — not run here (Docker unavailable); passed at merge of #85 |
| AC4 | `GET ?clientId=` newest-first, `GET /{id}`, idempotent soft `DELETE` | pass (inspection) | `QuoteController` + `QuoteRepository.findLiveByClientId`; `QuoteView` carries stored prices + inline position-ordered items. Behavioural coverage in `QuoteIT` (see AC3 note) |
| AC5 | Mobile `quotes.ts` wraps the four endpoints, mirrors `clients.ts` | pass | `apps/mobile/src/api/quotes.ts` putQuote/getQuote/listQuotes/deleteQuote + `Quote`/`QuoteItem`/`QuoteInput`; `version_conflict`/`validation_failed` surface as `ApiError`; typecheck green |
| AC6 | Client picker (+ new client) + save from calculator | pass | `__tests__/save-quote.test.tsx` — 6/6 green (pick existing client, add new client, title defaults from items, `QuoteInput` from calculator state, save disabled with no client, success toast) |
| AC7 | Fidelity + preview/API agreement; never creates an appointment; Aya accepts | pass | Code: `src/ui` tokens only, no appointment code, "קביעת תור" hidden, helper "שמירת הצעה אינה יוצרת תור". **T10:** screenshots waived by owner (no iOS simulator on host); deviations recorded in the Changelog (no `.ipad.html`; hidden "קביעת תור"). **T11:** Aya saved real quotes end-to-end and confirmed the saved totals reproduce the preview and persist under the client |

## Checks Run

- build: Gradle compiles (`./gradlew test`)
- lint: `npx eslint .` (mobile) — pass (0 errors; pre-existing `import/first` warnings on test files)
- typecheck: `npx tsc --noEmit` (mobile) — pass
- tests (mobile): `npx jest __tests__/save-quote.test.tsx` — 6/6 pass; full suite 1 unrelated failure (`gen-theme.test.ts`, see Issues)
- tests (API unit): `PricingVectorsTest` — pass (BUILD SUCCESSFUL on `main`)
- tests (API integration): `QuoteIT` and other `*IT` — not run (no Docker daemon on this host); passed at #85 merge

## Issues Found

| # | Severity | Issue | Route |
|---|---|---|---|
| 1 | low | `__tests__/theme/gen-theme.test.ts` fails on a CRLF/line-ending mismatch in `src/theme/tokens.generated.ts` — pre-existing Windows artifact, untouched by this spec | Separate fix: `npm run gen:theme` + line-ending normalization; owned by theme/foundation infra |
| 2 | low | API integration tests (`QuoteIT`, the AC3/AC4 behavioural coverage) not runnable here — no Docker daemon | Re-run `./gradlew test` on a Docker-capable host to re-confirm; they passed at #85 merge |

## Notes

- **Mode is setup.** AC3/AC4 are verified by code inspection plus the integration tests that passed at #85's merge; re-running `QuoteIT` needs Docker/Testcontainers, unavailable on this Windows host.
- **AC7 is now fully pass.** The interim report's two open halves are closed: T10 (screenshot pass — waived by owner, deviations recorded) and T11 (Aya's end-to-end acceptance — confirmed).
- **Cross-spec re-verification:** calculator-preview (#95) added a `neck-m-hard` case to the shared `fixtures/pricing-vectors.json`. The Java `PricingVectorsTest` now iterates it and stays green — the two pricing copies agree (architecture gotcha satisfied).
- The lone failing mobile test is on code this spec does not touch; it does not reflect on the save-quote work.
