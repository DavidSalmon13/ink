# QA Report — Tattoo API

> Spec: spec.md
> Date: 2026-12-10 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES

QA was run by **code inspection** plus the non-Docker checks: the backend Testcontainers
suite (`TattooIT`) could not execute because Docker is unavailable in this environment, so
AC2–AC8 are verified against the implementing code (file:line) rather than by a test run, and
AC10's backend build is unverified. See Notes.

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | `V11__tattoo.sql` creates `tattoo` on the synced-entity base with the columns, FKs, two check constraints, and indexes | pass | `apps/api/src/main/resources/db/migration/V11__tattoo.sql:10-33` — all columns incl. `client_id`→client, `appointment_id`→appointment, `photo_attachment_id`→attachment; `quote_item_id`/`sketch_id` no FK; `char_length(description)<=200`; `actual_minutes>0`; constraints `tattoo_linked_or_manual` + `tattoo_not_both`; indexes `tattoo_client`, `tattoo_appointment`. (Renamed from V10 — collision; spec changelog row 2026-12-10.) |
| AC2 | `PUT /tattoos/{id}` manual create/update under VersionedWrites; retry no-op; stale→409; live client; `appointmentId`/`quoteItemId` rejected | pass | `TattooService.java:58-67` (`writes.put` + `requireLiveClient`); `VersionedWrites.java:42-64` (retry/409 rules); `TattooController.java:45-61` — `@NotNull clientId`, `@Size(max=200) description`, `@Positive Integer actualMinutes`, `@NotNull completedAt`, `@Null appointmentId`/`@Null quoteItemId`. Tests `TattooIT.java:154-262` (not run — Docker). |
| AC3 | Appointment save auto-creates one tattoo per quote item (or one for a no-quote booking); links set; `completed_at` null | pass | `AppointmentService.java` `seedsFor` (per-item seeds or one appointment-description seed) + `save` calls `syncForAppointment`; `TattooService.java:87-120` create path, `newLinked` leaves `completedAt` null. Tests `TattooIT.java:265-289`. |
| AC4 | Re-save reconciles by `(appointment_id, quote_item_id)`: create missing, soft-delete orphans, keep survivors' edits; idempotent | pass | `TattooService.java:88-121` — diff on `quoteItemId`, orphans `writes.softDelete`, survivors never mutated. Tests `TattooIT.java:293-333`. |
| AC5 | `GET /tattoos/{id}` with computed `done` (never stored); 404 when missing/deleted | pass | `TattooService.java:150-166` `view` (`appointmentPassed` for linked, `completedAt != null` for manual) + `appointmentPassed` native query; `get` via `VersionedWrites.get` → 404 (`VersionedWrites.java:77-83`). Tests `TattooIT.java:337-372`. |
| AC6 | `GET /tattoos?clientId=` visible list (manual + passed-scheduled linked), excludes future/cancelled/deleted, ordered by effective completion desc | pass | `TattooRepository.java:34-45` `findVisibleByClientId` — left join appointment on live, `status='scheduled' AND start_at+make_interval(mins=>duration)<:now` OR `completed_at not null`, `order by coalesce(end, completed_at) desc`. Tests `TattooIT.java:376-401`. |
| AC7 | `DELETE` soft, 204, idempotent; deleting an appointment cascades to its tattoos | pass | `TattooService.java:76-78` (`writes.softDelete`) + `TattooController.java:84-88` (204); `AppointmentService.delete` → `softDeleteForAppointment` (`TattooService.java:124-130`). Tests `TattooIT.java:405-429`. |
| AC8 | Every endpoint needs Bearer; 401 otherwise; shared error envelope | pass | `auth/SecurityConfig.java:44-51` — only `/health`, `/auth/login`, `/error`, CORS preflight are permitAll; `.anyRequest().authenticated()` covers `/tattoos/**`. Envelope via `common/GlobalExceptionHandler` + `ApiException`. Tests `TattooIT.java:433-452`. |
| AC9 | `apps/mobile/src/api/tattoos.ts` typed `save`/`get`/`listByClient`/`delete` over `ApiClient`, exposing ApiError | pass | `apps/mobile/src/api/tattoos.ts:44-74` — four helpers over `api.apiFetch`; `Tattoo`/`TattooInput` types. `npm run typecheck` green. |
| AC10 | `./gradlew build` (incl. Testcontainers) + mobile typecheck/lint/test green; CI green | not verifiable | API: `compileJava`+`compileTestJava` green, but full `build` (Testcontainers) **not run** — Docker unavailable. Mobile: `typecheck` pass, `lint` pass, `test` 356/357 (1 pre-existing unrelated failure, see Issues). CI not run. |

## Checks Run

- build (api compile): `./gradlew compileJava compileTestJava` — pass
- build (api full, incl. Testcontainers): `./gradlew build` — **not run** (Docker unavailable)
- typecheck (mobile): `npm run typecheck` — pass
- lint (mobile): `npm run lint` — pass (2 pre-existing warnings in `AppointmentEditorModal.test.tsx`)
- tests (mobile): `npm test` — 356 passed, 1 failed (`__tests__/theme/gen-theme.test.ts`, pre-existing, unrelated)
- tests (api): `TattooIT` — **not run** (Docker unavailable)

## Issues Found

| # | Severity | Issue | Route |
|---|---|---|---|
| 1 | med | Backend Testcontainers suite (`TattooIT`, AC2–AC8) never executed — Docker unavailable. Behaviour is inspection-verified only. | Run `cd apps/api && ./gradlew build` with Docker up before merge |
| 2 | low | Mobile `npm test` red: `__tests__/theme/gen-theme.test.ts` — committed `src/theme/tokens.generated.ts` out of sync with `tokens.json`. Pre-existing, unrelated to tattoo-api (this spec adds only `src/api/tattoos.ts`). | `/hotfix` or `npm run gen:theme` (separate from this spec) |

## Notes

- **Verdict capped at PASS WITH NOTES** because AC10 is `not verifiable`: the API build with the
  Testcontainers tests could not run (no Docker). All of AC1–AC9 are verified by code inspection
  with file:line evidence, and the tests exist and compile (`compileTestJava` green) — they simply
  have not been executed. Re-run QA after `./gradlew build` passes with Docker to lift this to a
  clean PASS.
- **Design decisions applied during implementation** (all consistent with the spec):
  - `done` replicates `Appointment.isPassedAt`'s absolute-instant check via a native query rather
    than calling the method — `Appointment` is package-private, so this preserves appointment-module
    ownership. Same semantics.
  - `appointmentId`/`quoteItemId` are rejected on PUT via `@Null` (→ `validation_failed`) because
    Jackson otherwise silently ignores unknown JSON properties.
  - A manual PUT preserves the row's existing `sketchId`/`photoAttachmentId` (not part of the input)
    so a future photo isn't wiped on edit — forward-compatible with the tattoo-photo slice.
- **Hygiene:** only T11 (this QA) was open; no PR yet (expected — `pr` skill comes next). Spec
  `> Status: in-progress`, epic Specs table and header `in-progress` — consistent. `specs.index.yml`
  still shows `shaped` (generated file) — run `/refresh-indexes`.
