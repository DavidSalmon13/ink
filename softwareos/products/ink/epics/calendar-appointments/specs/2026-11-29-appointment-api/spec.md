# Appointment API

> Epic: ../../epic.md
> Status: in-progress
> Branch: feat/calendar-appointments/appointment-api
> Covers: PUT /appointments/{id}, GET /appointments/{id}, GET /appointments, DELETE /appointments/{id}, apps/api/src/main/java/app/ink/api/appointment/**, apps/api/src/main/resources/db/migration/V9__appointment.sql, apps/mobile/src/api/appointments.ts

## Overview

The backend for the Calendar & Appointments epic — the foundation the epic's four later slices
(calendar-view, appointment-editor, book-from-quote, cancel-postpone) all read and write through. It
turns the `Appointment` entity already specified in `data-model.md` into a Flyway-migrated table plus
versioned CRUD and the two list queries the app needs: a client's appointments (for the client card)
and a date range (for the calendar month view). "Completed/passed" is computed in Asia/Jerusalem and
never stored, exactly as the data model requires. It adds endpoints on top of the shared backend rules
from the `api-conventions` spec rather than reinventing them.

Two boundaries are drawn deliberately:

- **Tattoo auto-creation is deferred to the completed-tattoos epic.** The data model says a Tattoo is
  created automatically when an appointment is saved, but the `tattoo` table is owned by that epic and
  doesn't exist yet. This spec writes no tattoo rows — following the `quote_item.sketch_id` precedent
  (a cross-epic reference stays nullable, no FK, until the owning epic adds the table).
- **Monthly income aggregation is deferred to the My Data epic.** This spec exposes list-by-range so the
  calendar can render a month; the "Σ `agreedPrice` of passed appointments" money query is My Data's.

## Goals & User Stories

- As the developer of the calendar-view and appointment-editor specs, I get a ready appointment resource
  (create/update/read/list/delete) that follows the same versioned-write and error rules as quotes, so
  the UI specs add screens, not backend.
- As Aya (through those later screens), saving an appointment on my iPhone and iPad never creates
  duplicates, even when a save is retried on a bad connection.
- As Aya, if I edit the same appointment on both devices, the second save tells me it changed instead of
  silently overwriting it.
- As Aya, an appointment counts as "passed" exactly when its start time plus its duration is in the past
  in Israel time — never a stored flag that can go stale.
- As Aya, I can link an appointment to a saved quote, or have no quote at all (a walk-in booking).

## Acceptance Criteria

1. AC1: `V9__appointment.sql` creates the `appointment` table on the synced-entity base
   (client-assigned UUID `id`, server-set `created_at`/`updated_at` timestamptz, nullable `deleted_at`,
   integer `version`) with: `client_id` not null referencing `client(id)`; `quote_id` nullable
   referencing `quote(id)`; `start_at` timestamptz not null; `duration_minutes` integer not null with a
   `> 0` check; `agreed_price_agorot` bigint not null with a `>= 0` check; `description` text not null,
   `char_length <= 200`; `status` text not null `check (status in ('scheduled','cancelled'))` default
   `'scheduled'`; `notes` text nullable, `char_length <= 2000`. Indexes on `client_id` and `start_at`.
2. AC2: `PUT /appointments/{id}` creates (no `version`) or updates (matching `version`) under the
   `VersionedWrites` rules — an identical retry returns 200 with the same record and does not bump
   `version`; a `version` mismatch returns 409 `version_conflict` with the current record in
   `details.current`; no request ever creates a duplicate row. `clientId` must reference a live client
   and `quoteId`, when present, must reference a live quote, else the shared validation/not-found error.
3. AC3: `GET /appointments/{id}` returns the appointment including a **computed** `passed` boolean =
   `status = 'scheduled' AND start_at + duration_minutes < now`, evaluated in **Asia/Jerusalem**; it is
   never stored. A missing or soft-deleted id returns 404 `not_found`.
4. AC4: `GET /appointments?clientId=` lists a client's live appointments ordered by `start_at` (for the
   client card). `GET /appointments?from=&to=` lists live appointments whose `start_at` falls in the
   `[from, to)` range (for the calendar month view). Soft-deleted rows are excluded from both.
5. AC5: `DELETE /appointments/{id}` soft-deletes (sets `deleted_at`), returns 204, and is idempotent;
   deleted rows are excluded from reads. Cancelling an appointment (`status = 'cancelled'` via a PUT) is
   a distinct operation from deleting it — the field and its transition exist here; the cancel/postpone
   UX is the `cancel-postpone` spec.
6. AC6: `status` defaults to `scheduled`; a PUT may set it to `cancelled`; a cancelled appointment is
   never computed as `passed`.
7. AC7: Every endpoint requires a valid `Authorization: Bearer` session and returns 401 `unauthorized`
   without one. Every error uses the shared `{"error": {"code","message","details"?}}` envelope.
8. AC8: `apps/mobile/src/api/appointments.ts` provides typed helpers — `save` (PUT), `get`,
   `listByClient`, `listByRange`, `delete` — over the existing `ApiClient`, exposing `ApiError`
   `code`/`message`/`details`.
9. AC9: `./gradlew build` passes, including Testcontainers integration tests (Postgres) covering
   AC2–AC7. Mobile `npm run typecheck`, `npm run lint` and `npm test` pass. CI is green.

## Technical Approach

Mirror the `quote` package end to end (`QuoteController` / `QuoteService` / `QuoteRepository` / entity +
`V7__quote.sql`), reusing everything in `common/`:

- **Entity & repo:** `appointment/Appointment.java` extends `common/SyncedEntity`.
  `AppointmentRepository` exposes live-only reads (`deleted_at is null`): `findLiveById`,
  `findLiveByClientId` (ordered by `start_at`), and `findLiveByStartAtBetween(from, to)`.
- **Service:** `appointment/AppointmentService.java` saves through `common/VersionedWrites.put(...)`
  using the same create / same-as / set / view lambda shape as `QuoteService.save`. It validates a live
  client and, when `quoteId` is present, a live quote. `get` and `delete` mirror the quote service.
  `view()` computes `passed` against **Asia/Jerusalem** (the `Settings.timezone` value); the flag is
  never persisted.
- **Controller:** `appointment/AppointmentController.java` — `PUT /appointments/{id}`,
  `GET /appointments/{id}`, `GET /appointments?clientId=`, `GET /appointments?from=&to=`,
  `DELETE /appointments/{id}`. A Bean-Validation `AppointmentInput` record DTO (`version?`, `clientId`,
  `quoteId?`, `startAt`, `durationMinutes > 0`, `agreedPriceAgorot >= 0`, `description` ≤ 200,
  `status` pattern `scheduled|cancelled`, `notes?` ≤ 2000). Bearer-guarded like `QuoteController`; errors
  flow through the existing `GlobalExceptionHandler`.
- **Schema:** `quote_id` is a nullable FK to `quote`; `client_id` is a not-null FK to `client`. Money is
  integer agorot. The `status` check and default live in the migration.
- **Mobile:** `apps/mobile/src/api/appointments.ts` follows `src/api/quotes.ts` over the existing
  `ApiClient` — typed request/response records and the five helpers.

## Out of Scope

- Tattoo auto-creation on save/passed and the `tattoo` table (completed-tattoos epic).
- Monthly income aggregation — "Σ `agreedPrice` of passed appointments" (My Data epic).
- The calendar/agenda screen and the new/edit modal (calendar-view, appointment-editor specs).
- The cancel/postpone user flows and their propagation UX (cancel-postpone spec) — only the `status`
  field and transition exist here.
- Booking from a saved quote's pre-fill flow (book-from-quote spec) — the `quote_id` link exists here,
  but copying a quote's description/price/duration into an appointment is that spec's concern.
- Reminders, notifications, delta/"changed since" sync (online-first per architecture.md).

## Standards Applied

- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch off main per spec,
  conventional commits scoped to the epic, PRs via the pr skill.

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-11-29 | David Schwartzman | created | Initial shaping | — |
