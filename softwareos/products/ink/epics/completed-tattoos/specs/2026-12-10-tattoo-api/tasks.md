# Tasks — Tattoo API

> Epic: completed-tattoos
> Spec: 2026-12-10-tattoo-api
> Branch: feat/completed-tattoos/tattoo-api
> PR: https://github.com/DavidSalmon13/ink/pull/107

## Schema & entity

- [x] T1 Add `V11__tattoo.sql` migration (apps/api/.../db/migration/) — table on the synced-entity base with the columns, FKs, two check constraints, and indexes from AC1
- [x] T2 Add `tattoo/Tattoo.java` extending `common/SyncedEntity` with `sameAs`/`set` mirroring `Appointment.java`
- [x] T3 Add `tattoo/TattooRepository.java` — `findLiveById`, `findLiveByClientId`, `findLiveByAppointmentId`, and the visible-list query (AC6)

## Service & endpoints

- [x] T4 Add `tattoo/TattooService.java` — `save`/`get`/`delete` via `VersionedWrites`, plus `view()` computing `done` by reusing `Appointment.isPassedAt` (AC2, AC5, AC7)
- [x] T5 Implement `syncForAppointment(appointment, items)` — reconcile-preserve-edits: create missing, soft-delete orphans by `(appointment_id, quote_item_id)`, leave survivors untouched; idempotent (AC3, AC4)
- [x] T6 Implement `softDeleteForAppointment(appointmentId)` for appointment-delete cascade (AC7)
- [x] T7 Add `tattoo/TattooController.java` + `TattooInput` DTO — PUT/GET/GET-list/DELETE, Bearer-guarded, rejecting `appointmentId`/`quoteItemId` on PUT (AC2, AC6, AC8)
- [x] T8 Hook `AppointmentService.save` → `syncForAppointment` and `AppointmentService.delete` → `softDeleteForAppointment`, reading the quote's items via EntityManager (cross-spec touch)

## Mobile client

- [x] T9 Add `apps/mobile/src/api/tattoos.ts` — typed `save`/`get`/`listByClient`/`delete` over `ApiClient`, mirroring `appointments.ts` (AC9)

## Verification

- [x] T10 Write Testcontainers integration tests (Postgres) for auto-creation, reconcile/idempotency, done-computation, visible-list filtering, cascade soft-delete, and auth — TDD, mapped to AC2–AC8 (testing skill)
- [x] T11 Run QA against acceptance criteria (qa skill)
