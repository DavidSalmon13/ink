# Tasks — Appointment API

> Epic: calendar-appointments
> Spec: 2026-11-29-appointment-api
> Branch: feat/calendar-appointments/appointment-api
> PR: https://github.com/DavidSalmon13/ink/pull/91
> Reviewed: 2026-11-30 APPROVE
> SecurityReviewed: 2026-11-30 APPROVE

## Schema & API

- [x] T1 Failing Testcontainers ITs (testing skill, TDD): idempotent `PUT` create/retry, 409 `version_conflict` with `details.current`, computed `passed` across an Asia/Jerusalem boundary, clientId/quoteId validation, soft-delete idempotency, list-by-client + list-by-range (AC2–AC6)
- [x] T2 `V9__appointment.sql`: appointment table on the synced-entity base (`client_id` FK, `quote_id` nullable FK, `start_at`, `duration_minutes`, `agreed_price_agorot`, `description`, `status` scheduled|cancelled default scheduled, `notes`) + indexes on `client_id` and `start_at` (AC1)
- [x] T3 `appointment/Appointment.java` (extends `SyncedEntity`) + `AppointmentRepository` (`findLiveById`, `findLiveByClientId` ordered by `start_at`, `findLiveByStartAtBetween`) (AC1, AC4)
- [x] T4 `appointment/AppointmentService.java`: `save` via `VersionedWrites` (validate live client + optional live quote), `get`, `delete`, `view()` with computed `passed` in Asia/Jerusalem (AC2, AC3, AC6)
- [x] T5 `appointment/AppointmentController.java`: `PUT /appointments/{id}`, `GET /appointments/{id}`, `GET /appointments?clientId=`, `GET /appointments?from=&to=`, `DELETE /appointments/{id}` — mirrors `QuoteController`, Bearer-guarded (AC2–AC5, AC7)
- [x] T6 `apps/mobile/src/api/appointments.ts`: typed `save`/`get`/`listByClient`/`listByRange`/`delete` over `ApiClient`, exposing `ApiError` details (AC8)

## Verification

- [x] T7 Make the T1 ITs pass and fill any missing AC coverage; mobile typecheck/lint/test green (testing skill) (AC9)
- [x] T8 Run QA against acceptance criteria (qa skill) — PASS WITH NOTES (qa-report.md, 2026-11-30)
