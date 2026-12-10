# Tattoo API

> Epic: ../../epic.md
> Status: in-progress
> Branch: feat/completed-tattoos/tattoo-api
> Covers: PUT /tattoos/{id}, GET /tattoos/{id}, GET /tattoos, DELETE /tattoos/{id}, apps/api/src/main/java/app/ink/api/tattoo/**, apps/api/src/main/resources/db/migration/V11__tattoo.sql, apps/mobile/src/api/tattoos.ts

## Overview

The backend foundation for the Completed Tattoos & Gallery epic — the resource the epic's three
later slices (tattoo-photo, tattoos-tab, work-gallery) read and write through. It turns the
`Tattoo` entity already specified in `data-model.md` into a Flyway-migrated table plus versioned
CRUD, and it delivers the two Tattoo-specific behaviours the data model demands:

- **Auto-creation on appointment save.** When an appointment is saved, one tattoo is created per
  quote item (or one if the appointment has no quote). This closes the boundary the `appointment-api`
  spec deliberately left open ("Tattoo auto-creation is deferred to the completed-tattoos epic").
  The sync logic lives in this spec's `tattoo` package; `AppointmentService.save` and `.delete`
  gain a one-line call into it — a documented cross-spec touch, recorded in references.md. The
  appointment module keeps ownership of its files.
- **Computed "done", never stored.** A tattoo linked to an appointment is done exactly when that
  appointment is `scheduled` and has passed (reusing `Appointment.isPassedAt`, an absolute-instant
  comparison); it is hidden while the appointment is in the future or cancelled. A hand-entered
  tattoo (no appointment) carries its own `completedAt`.

It adds endpoints on top of the shared backend rules from the `api-conventions` spec
(versioned writes, soft delete, the error envelope, Bearer auth) rather than reinventing them.

Boundaries drawn deliberately:
- **Photos are the `tattoo-photo` slice.** This spec adds the nullable `photo_attachment_id`
  column and preserves it across syncs, but the presigned-R2 upload/attach/replace flow is that
  spec's concern.
- **Screens are tattoos-tab / work-gallery.** This spec ships only the API and a typed mobile
  client; no UI.
- **Sketch linkage stays loose.** `sketch_id` is nullable with no FK until the Sketch epic adds the
  table, per the `quote_item.sketch_id` precedent.

## Goals & User Stories

- As the developer of tattoos-tab and work-gallery, I get a ready tattoo resource
  (create/update/read/list/delete) following the same versioned-write and error rules as
  appointments, so the later specs add screens, not backend.
- As Aya, when I save an appointment its tattoo record(s) appear automatically — one per quote
  item, or one for a no-quote booking — with no bookkeeping.
- As Aya, editing an appointment never duplicates its tattoos and never wipes a photo, actual
  duration, or note I already added; if I remove a quote item, its tattoo quietly goes away.
- As Aya, a tattoo shows as done exactly when its appointment has passed and wasn't cancelled —
  never a stored flag that can go stale.
- As Aya, I can record a tattoo I did before the app existed, with no appointment, by giving it a
  completion date by hand.

## Acceptance Criteria

1. AC1: `V11__tattoo.sql` creates the `tattoo` table on the synced-entity base (client-assigned
   UUID `id`, server-set `created_at`/`updated_at` timestamptz, nullable `deleted_at`, integer
   `version`) with: `client_id` not null referencing `client(id)`; `appointment_id` nullable
   referencing `appointment(id)`; `quote_item_id` uuid nullable (no FK — quote items are mutable
   children, matched logically, per the `sketch_id` precedent); `sketch_id` uuid nullable (no FK);
   `description` text not null, `char_length <= 200`; `body_placement` text nullable;
   `actual_minutes` integer nullable with a `> 0` check; `photo_attachment_id` nullable referencing
   `attachment(id)`; `completed_at` timestamptz nullable. Two check constraints: a tattoo is either
   appointment-linked or manual (`appointment_id is not null OR completed_at is not null`) and never
   both (`NOT (appointment_id is not null AND completed_at is not null)`). Indexes on `client_id`
   and `appointment_id`.
2. AC2: `PUT /tattoos/{id}` creates (no `version`) or updates (matching `version`) a **manual**
   tattoo under the `VersionedWrites` rules — identical retry returns 200 with the same record and
   no `version` bump; a mismatch returns 409 `version_conflict` with `details.current`; no request
   ever creates a duplicate row. The input carries `clientId` (must reference a live client),
   `description` (≤ 200), optional `bodyPlacement`, optional `actualMinutes` (> 0), and
   `completedAt`; `appointmentId`/`quoteItemId` are rejected on this endpoint (auto-created tattoos
   are server-owned).
3. AC3: Saving an appointment auto-creates one tattoo per quote item of its quote (seeding
   `description`, `body_placement`, `sketch_id` from the item), or a single tattoo seeded from the
   appointment `description` when there is no quote. Each row links `appointment_id` and, when
   applicable, `quote_item_id`; `completed_at` stays null (done is computed).
4. AC4: Re-saving an appointment **reconciles** its tattoos: rows are matched by
   `(appointment_id, quote_item_id)` — missing ones are created, and a tattoo whose quote item is
   no longer present is soft-deleted (orphan). Surviving rows keep every user-edited field
   (`photo_attachment_id`, `actual_minutes`, `body_placement`, and a `description` the user changed)
   untouched. Re-running an identical save creates, deletes, and changes nothing (idempotent).
5. AC5: `GET /tattoos/{id}` returns the tattoo with a **computed** `done` boolean: for an
   appointment-linked tattoo, `done = appointment.status = 'scheduled' AND appointment passed`
   (reusing `Appointment.isPassedAt(now)`); for a manual tattoo, `done = completed_at is not null`.
   The flag is never stored. A missing or soft-deleted id returns 404 `not_found`.
6. AC6: `GET /tattoos?clientId=` lists a client's **visible** tattoos — manual tattoos plus
   appointment-linked tattoos whose appointment is live, `scheduled`, and passed — excluding those
   whose appointment is in the future or cancelled, and excluding soft-deleted rows. Ordered by
   effective completion time (appointment end, or `completed_at`) descending.
7. AC7: `DELETE /tattoos/{id}` soft-deletes (sets `deleted_at`), returns 204, and is idempotent;
   deleted rows are excluded from reads. Soft-deleting an appointment soft-deletes its auto-created
   tattoos.
8. AC8: Every endpoint requires a valid `Authorization: Bearer` session and returns 401
   `unauthorized` without one. Every error uses the shared `{"error": {"code","message","details"?}}`
   envelope.
9. AC9: `apps/mobile/src/api/tattoos.ts` provides typed helpers over the existing `ApiClient` —
   `save` (PUT, manual tattoos), `get`, `listByClient`, `delete` — exposing `ApiError`
   `code`/`message`/`details`.
10. AC10: `./gradlew build` passes, including Testcontainers integration tests (Postgres) covering
    AC2–AC8. Mobile `npm run typecheck`, `npm run lint`, and `npm test` pass. CI is green.

## Technical Approach

Mirror the `appointment` package end to end (`Appointment` / `AppointmentController` /
`AppointmentService` / `AppointmentRepository` + `V9__appointment.sql`), reusing everything in
`common/`:

- **Entity & repo:** `tattoo/Tattoo.java` extends `common/SyncedEntity`. `TattooRepository` exposes
  live-only reads (`deleted_at is null`): `findLiveById`, `findLiveByClientId`, and
  `findLiveByAppointmentId` (for reconciliation). The visible-list query (AC6) joins `appointment`
  and filters `status = 'scheduled' AND start_at + duration_minutes < now` OR `completed_at is not
  null`, ordered by effective completion desc.
- **Service:** `tattoo/TattooService.java`. `save`/`get`/`delete` mirror `AppointmentService`,
  writing manual tattoos through `common/VersionedWrites.put(...)`. `view()` computes `done`
  (reusing the appointment's passed check; fetch the linked appointment via the repository/EM).
  A `syncForAppointment(Appointment, items)` method does the reconcile-preserve-edits logic
  (AC3–AC4): load live tattoos by appointment id, diff against the current quote-item set keyed on
  `quote_item_id`, insert missing, soft-delete orphans, leave survivors alone. A
  `softDeleteForAppointment(appointmentId)` supports AC7.
- **Controller:** `tattoo/TattooController.java` — `PUT /tattoos/{id}`, `GET /tattoos/{id}`,
  `GET /tattoos?clientId=`, `DELETE /tattoos/{id}`. A Bean-Validation `TattooInput` record DTO
  (`version?`, `clientId`, `description` ≤ 200, `bodyPlacement?`, `actualMinutes? > 0`,
  `completedAt`); `appointmentId`/`quoteItemId` are not accepted. Bearer-guarded like
  `AppointmentController`; errors flow through the existing `GlobalExceptionHandler`.
- **Appointment hook (cross-spec touch):** `AppointmentService.save` calls
  `tattooService.syncForAppointment(...)` after the appointment upsert, inside the same transaction;
  `AppointmentService.delete` calls `tattooService.softDeleteForAppointment(id)`. Quote items are
  read for the appointment's quote; because `QuoteItem` is package-private to the quote package, the
  sync reads them via `EntityManager`/native query (the pattern `requireLiveQuote` already uses).
  This adds a dependency from the appointment package to the tattoo package but transfers no
  ownership of appointment files.
- **Schema:** `appointment_id` nullable FK to `appointment`; `client_id` not-null FK to `client`;
  `photo_attachment_id` nullable FK to `attachment`; `quote_item_id`/`sketch_id` nullable, no FK.
  The two check constraints live in the migration.
- **Mobile:** `apps/mobile/src/api/tattoos.ts` follows `src/api/appointments.ts` over the existing
  `ApiClient` — typed request/response records and the four helpers.

## Out of Scope

- The photo upload/attach/replace flow and presigned-R2 handling (tattoo-photo spec) — only the
  nullable `photo_attachment_id` column and its edit-preservation exist here.
- The client-card Tattoos tab and the gallery screen (tattoos-tab, work-gallery specs).
- The gallery query "completed tattoos with a photo, each once" (work-gallery spec) — this spec's
  list is per-client and photo-agnostic.
- Monthly income / My Data aggregation.
- Quote edits that renumber items after an appointment is booked: reconciliation keys on
  `quote_item_id`, so items reissued with new UUIDs are treated as removed+added. Handling re-linking
  across a quote edit is out of scope for this slice.
- Sketch `status = done` propagation when a completed tattoo references a sketch (Sketch epic owns
  the table).
- Delta/"changed since" sync (online-first per architecture.md).

## Standards Applied

- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch off main per
  spec, conventional commits scoped to the epic, PRs via the pr skill.

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-12-10 | David Schwartzman | created | Initial shaping | — |
| 2026-12-10 | David Schwartzman | corrected | Migration renamed `V10__tattoo.sql` → `V11__tattoo.sql` (V10 taken by `quote_design_minutes`) | T1 |
