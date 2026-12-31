# QA Report — Sketch API

> Spec: spec.md
> Date: 2026-12-31 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | `V12__sketch.sql` creates `sketch` on the synced-entity base (title ≤120, nullable `image_attachment_id`→attachment, `status` check `available`/`reserved`, `reserved_for_client_id`→client, tags/notes, reserved↔client check, indexes on status + reserved); adds deferred `tattoo.sketch_id`/`quote_item.sketch_id` FKs after orphan null-out | pass | Inspection `V12__sketch.sql:8-50` — all columns, `sketch_reserved_has_client` iff-check, both FKs `on delete set null` with defensive `update … set sketch_id = null`; V11 is the latest prior migration, V8 absent |
| AC2 | `PUT /sketches/{id}` create/update under `VersionedWrites` — identical retry 200 no bump, mismatch 409 `version_conflict` + `details.current`, no duplicate row | pass | `SketchIT.createReturnsTheSketchAtVersion0Available`, `identicalCreateRetryReturnsTheSameRecordWithoutADuplicate`, `updateWithTheCurrentVersionSavesAndBumpsIt`, `aStaleVersionIs409WithTheCurrentRecord`; `SketchService.save:43-53`→`VersionedWrites.put` |
| AC3 | Reservation integrity at both layers (400 `validation_failed` + `details.fields`; live-client check; DB constraint backstop); `status = 'done'` rejected on input | pass | `SketchIT.reservingNeedsAClientAndAClientNeedsReserved`, `reservingForAnUnknownClientIsValidationFailed`, `aBlankTitleOrDoneStatusIsValidationFailed`; `SketchService.validateReservation:90-101`, `@Pattern("available\|reserved")` `SketchController:45`; DB `sketch_reserved_has_client` |
| AC4 | `GET /sketches/{id}` with computed effective `status` (`done` via exact tattoo-completed rule), 404 on missing/soft-deleted | pass | `SketchIT.statusBecomesDoneWhenACompletedTattooReferencesTheSketch`, `doneOverridesAStoredReservedStatus`, `getUnknownOrSoftDeletedIs404`; `SketchService.isDone:118-128` |
| AC5 | `GET /sketches` lists live, `?status=` by effective status, `?q=` title/tags case-insensitive partial, newest-first, carries `reservedForClientId` | pass | `SketchIT.listFiltersByEffectiveStatusAndSearchesTitleAndTags`, `listIsNewestFirstAndExcludesSoftDeleted`; `SketchRepository.search`/`findLive`/`doneSketchIds`, `SketchService.list:65-77` |
| AC6 | `DELETE /sketches/{id}` soft-deletes, 204, idempotent; deleted rows excluded from reads | pass | `SketchIT.deleteIsSoftAndIdempotent`; `SketchService.delete:80-82`→`VersionedWrites.softDelete` |
| AC7 | Nullable `image_attachment_id` round-trips and is preserved across updates (upload flow out of scope) | pass | Inspection: `SketchInput.imageAttachmentId` carried through `save`/`sameAs`/`set` (`Sketch.java:42-63`, `SketchService.save:46-51`). No dedicated round-trip test — see Notes |
| AC8 | Every endpoint Bearer-guarded, 401 `unauthorized` without; shared `{error:{code,message,details?}}` envelope | pass | `SketchIT.everySketchEndpointRequiresTheOwnerToken`; envelope asserted via `error(...)`/`fields(...)` helpers throughout `SketchIT` |
| AC9 | `apps/mobile/src/api/sketches.ts` typed `save`/`get`/`list`/`delete` over `ApiClient`, surfacing `ApiError` code/message/details | pass | `__tests__/api/sketches.test.ts` ran green (8/8); `npm run typecheck` clean; mirrors `tattoos.ts` naming |
| AC10 | `./gradlew build` (incl. Testcontainers IT, AC2–AC8) + mobile typecheck/lint/test pass; CI green | not verifiable (locally) | Mobile typecheck/lint/sketch-tests green; API `compileJava`+`compileTestJava` pass. **`./gradlew build` with the Postgres Testcontainers IT could not run — Docker is absent on this Windows host** (per T8, runs in CI). CI status not checked in this run |

## Checks Run

- build (API, full incl. IT): `./gradlew build` — **not run** (Docker absent; Testcontainers IT requires it)
- compile (API): `./gradlew compileJava compileTestJava` — pass
- typecheck (mobile): `npm run typecheck` (`tsc --noEmit`) — pass
- lint (mobile): `npm run lint` (`expo lint`) — pass (2 warnings, unrelated untouched file)
- tests (mobile, scoped): `npx jest __tests__/api/sketches.test.ts` — pass (8 passed)
- tests (mobile, full): `npx jest` — 376 passed, 2 failed (both pre-existing, outside this branch's diff — see Notes)

## Issues Found

(none) — no defects in the spec's implementation.

## Notes

- **Verdict capped at PASS WITH NOTES** because AC10's `./gradlew build` + Testcontainers integration tests (which exercise AC2–AC8 at runtime) could not be run here — Docker is unavailable on this Windows host. T8 records this as "runs in CI". The ACs were verified by inspecting the implementation and the (present, correct) integration-test code, plus running the mobile layer green. **To fully clear AC10, confirm CI is green** (or run `./gradlew build` on a Docker-capable host) before merge.
- **AC7 has no dedicated test.** The `image_attachment_id` column and its pass-through on update are verified by inspection only; `SketchIT` doesn't assert round-trip preservation of `imageAttachmentId` across an edit. The field is otherwise owned by the `sketch-photo` slice. Low risk; optional to add a one-line IT assertion.
- **Pre-existing unrelated failures.** The full mobile suite shows 2 failures in `__tests__/reopen-edit.test.tsx` and 2 lint warnings in `src/features/appointments/AppointmentEditorModal.test.tsx`. Both files are untouched by this branch (not in `git diff origin/main...HEAD`); local `main` is 73 commits behind `origin/main`. They belong to the calculator/appointments area, not sketch-api.
- **Hygiene:** T1–T8 are `[x]`; T9 (this QA task) is in progress. Changelog consistent — the single `corrected` row (AC3 → 400 `validation_failed`) matches `SketchService.invalidField` (`ApiException(BAD_REQUEST, "validation_failed", …)`). No hotfix rows. Spec `> Status: in-progress` matches reality. No PR open yet and no `> PR:` line in tasks.md — expected; the `pr` skill records it.
