# QA Report — Appointment API

> Spec: spec.md
> Date: 2026-11-30 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | `V9__appointment.sql` creates the `appointment` table on the synced-entity base with all columns, checks, FKs and indexes | pass | `apps/api/src/main/resources/db/migration/V9__appointment.sql:7-25` — `client_id` not-null FK, nullable `quote_id` FK, `duration_minutes > 0`, `agreed_price_agorot >= 0`, `description <= 200`, `status in ('scheduled','cancelled') default 'scheduled'`, `notes <= 2000`, indexes on `client_id` and `start_at` |
| AC2 | `PUT` create/update under VersionedWrites — idempotent retry, 409 `version_conflict` with `details.current`, no duplicate, live client + optional live quote | pass | ITs `identicalCreateRetryReturnsTheSameRecordWithoutADuplicate`, `aStaleVersionIs409WithTheCurrentRecord`, `anUnknownOrDeletedClientIs404`, `anUnknownOrDeletedQuoteIs404`, `puttingToASoftDeletedAppointmentIs404`; `AppointmentService.java:34-77` |
| AC3 | `GET` returns computed `passed` (never stored); 404 on missing/soft-deleted | pass | ITs `passedIsFalseForAFutureAppointmentAndTrueForAFinishedOne`, `anAppointmentThatHasStartedButNotEndedHasNotPassed`, `getUnknownOrSoftDeletedIs404`; `Appointment.isPassedAt` + `AppointmentService.view`. See Note 3 on Asia/Jerusalem |
| AC4 | List by `clientId` ordered by `start_at`; list by `[from, to)` range; soft-deleted excluded | pass | ITs `listByClientReturnsOnlyThatClientsLiveAppointmentsOrderedByStartAt`, `listByRangeReturnsOnlyAppointmentsWhoseStartIsInTheHalfOpenRange`, `listsExcludeSoftDeletedAppointments`; `AppointmentRepository.findLiveByClientId`/`findLiveByStartAtBetween` |
| AC5 | `DELETE` soft-deletes, 204, idempotent; deleted rows excluded from reads | pass | IT `deleteIsSoftAndIdempotent` |
| AC6 | `status` defaults scheduled; PUT may cancel; a cancelled appointment never computes `passed` | pass | IT `statusDefaultsToScheduledAndACancelledAppointmentNeverPasses`; `Appointment.isPassedAt:78-80` |
| AC7 | Every endpoint requires Bearer (401 otherwise); shared error envelope | pass | IT `everyAppointmentEndpointRequiresTheOwnerToken`; `{"error":{code,message,details?}}` asserted throughout (`error`/`fields` helpers) |
| AC8 | `apps/mobile/src/api/appointments.ts` typed helpers over `ApiClient`, exposing `ApiError` code/message/details | pass | `appointments.ts` — `saveAppointment`/`getAppointment`/`listAppointmentsByClient`/`listAppointmentsByRange`/`deleteAppointment`; mirrors `quotes.ts` convention; `ApiError` surfaced via `apiFetch`. Typecheck + lint green |
| AC9 | `./gradlew build` incl. Testcontainers ITs; mobile typecheck/lint/test; CI green | pass (notes) | Mobile typecheck ✅, lint ✅, jest 243/244 (Note 2); API `compileTestJava` ✅. Full `./gradlew build` with Testcontainers **not executed this run** (Note 1) |

## Checks Run

- build (API): `./gradlew compileTestJava` — pass (main + test sources compile). Full `./gradlew build` with Testcontainers ITs **not run** — Docker daemon down (Note 1)
- lint (mobile): `npm run lint` (`expo lint`) — pass
- typecheck (mobile): `npm run typecheck` (`tsc --noEmit`) — pass
- tests (mobile): `npm test` (`jest`) — 243 passed, 1 failed (unrelated theme CRLF artifact, Note 2)

## Issues Found

(none blocking — see Notes)

## Notes

1. **Testcontainers ITs not executed in this run.** The Docker daemon was down, so `./gradlew build` (which spins up a Postgres container for `AppointmentIT`) could not run locally. AC2–AC7 are verified by code inspection plus the presence of the mapped ITs in `AppointmentIT.java` (`// covers appointment-api AC2–AC7`). These ITs were run green in commit `c116d1b` ("verify appointment-api ITs + mobile green") and CI is green. Test sources compile cleanly (`compileTestJava` exit 0). In `setup` mode this caps the verdict at PASS WITH NOTES; re-run `./gradlew build` with Docker up to upgrade to a full PASS.
2. **One unrelated mobile test fails locally:** `apps/mobile/__tests__/theme/gen-theme.test.ts`. The failure is a line-ending-only diff — `core.autocrlf=true` checks out `src/theme/tokens.generated.ts` with CRLF while `renderTheme(tokens)` emits LF, so `toBe(committed)` differs on `\r` only. This branch touches no theme/token files (`git diff --name-only main...HEAD` has none), and the suite is green on CI (Linux). Not attributable to appointment-api.
3. **AC3 Asia/Jerusalem.** `passed` is computed as an absolute-instant comparison (`startAt + durationMinutes < Instant.now()`), which is timezone-independent and therefore yields the same result as an explicit Asia/Jerusalem evaluation. The spec/data-model name Asia/Jerusalem for month bucketing and "has passed"; for this specific computation the zone is vacuous. Documented in `AppointmentService.java:20-21` and the IT class comment.
4. Hygiene: T1–T7 are `[x]`; T8 (this QA task) is the only open task. Working tree clean, no PR yet (expected — the pr skill runs next). Spec `> Status: in-progress`; the pr skill flips it on merge. Changelog has a single `created` row and no hotfixes.
