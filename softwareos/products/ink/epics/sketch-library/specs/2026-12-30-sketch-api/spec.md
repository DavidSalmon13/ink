# Sketch API

> Epic: ../../epic.md
> Status: in-progress
> Branch: feat/sketch-library/sketch-api
> Covers: PUT /sketches/{id}, GET /sketches/{id}, GET /sketches, DELETE /sketches/{id}, apps/api/src/main/java/app/ink/api/sketch/**, apps/api/src/main/resources/db/migration/V12__sketch.sql, apps/mobile/src/api/sketches.ts

## Overview

The backend foundation for the Sketch Library & Client Mode epic — the resource its three later
slices (sketch-photo, sketch-library, client-mode) read and write through. It turns the `Sketch`
entity already specified in `data-model.md` into a Flyway-migrated table plus versioned CRUD, and it
delivers the two Sketch-specific behaviours the data model demands:

- **Reserved requires a client.** `reserved_for_client_id` is present exactly when `status =
  reserved`, enforced by both a DB check constraint and API validation (data-model Decision #6).
- **Computed "done", never stored.** A sketch is **done** when a live, completed tattoo references it
  via `tattoo.sketch_id`. The stored `status` therefore only ever holds `available` or `reserved`;
  `done` is overlaid on read by reusing the exact tattoo "completed" predicate from the `tattoo-api`
  spec — not a stored flag that can go stale, per `architecture.md`.

It also closes a boundary the earlier epics deliberately left open. `tattoo.sketch_id` and
`quote_item.sketch_id` have been nullable references **with no FK** "until the Sketch epic adds the
table" (tattoo-api Out of Scope; the `quote_item.sketch_id` precedent). Now the table exists, this
spec's migration adds those foreign keys.

It adds endpoints on top of the shared backend rules from the `api-conventions` spec (versioned
writes, soft delete, the error envelope, Bearer auth) rather than reinventing them.

Boundaries drawn deliberately:
- **The image is the `sketch-photo` slice.** This spec adds the nullable `image_attachment_id` column
  and preserves it across syncs, but the presigned-R2 upload/attach/replace flow is that spec's concern.
- **Screens are sketch-library / client-mode.** This spec ships only the API and a typed mobile
  client; no UI, no app-local client mode.
- **The quote-item sketch picker stays out.** Writing `quote_item.sketch_id` from the calculator is
  the calculator-quotes epic's concern; this spec only adds the column's FK.

## Goals & User Stories

- As the developer of sketch-library and client-mode, I get a ready sketch resource
  (create/update/read/list/delete) following the same versioned-write and error rules as tattoos and
  appointments, so the later specs add screens, not backend.
- As Aya, I can create a sketch with a title, tags and notes, and reserve it for a specific client —
  and the API refuses a reservation with no client, or a client on a non-reserved sketch.
- As Aya, a sketch shows as **done** exactly when a completed tattoo references it — never a stored
  flag I have to flip or that can go stale.
- As Aya, I can filter the list by status (available / reserved / done) and search it by title or tag.

## Acceptance Criteria

1. AC1: `V12__sketch.sql` creates the `sketch` table on the synced-entity base (client-assigned UUID
   `id`, server-set `created_at`/`updated_at` timestamptz, nullable `deleted_at`, integer `version`)
   with: `title` text not null, `char_length <= 120`; `image_attachment_id` uuid nullable referencing
   `attachment(id)`; `status` text not null default `'available'` with a `check (status in
   ('available','reserved'))` — **`done` is never stored**; `reserved_for_client_id` uuid nullable
   referencing `client(id)`; `tags` text nullable; `notes` text nullable. A check constraint ties
   reservation to a client: `reserved_for_client_id is not null` **iff** `status = 'reserved'`. Index
   on `status` and on `reserved_for_client_id`. The migration also adds the deferred foreign keys
   `tattoo.sketch_id → sketch(id)` and `quote_item.sketch_id → sketch(id)` (both nullable,
   `on delete set null`), after nulling any pre-existing orphan `sketch_id` values so the constraint
   validates. **V11 is the latest applied migration; V8 was skipped and must not be reused.**
2. AC2: `PUT /sketches/{id}` creates (no `version`) or updates (matching `version`) a sketch under the
   `VersionedWrites` rules — identical retry returns 200 with the same record and no `version` bump;
   a mismatch returns 409 `version_conflict` with `details.current`; no request ever creates a
   duplicate row. The input carries `title` (≤ 120), optional `tags`, optional `notes`, `status`
   (`available` | `reserved`), `reservedForClientId`, and optional `imageAttachmentId`.
3. AC3: Reservation integrity is enforced at **both** layers: `status = reserved` with no
   `reservedForClientId`, or a `reservedForClientId` on a non-`reserved` sketch, returns 400
   `validation_failed` (the shared code for field errors; see Changelog) with the offending field in
   `details.fields`; a `reservedForClientId` must reference a live client (else the same). The DB check
   constraint is the backstop. `status = 'done'` is rejected on input (it is computed, not set).
4. AC4: `GET /sketches/{id}` returns the sketch with a **computed** effective `status`: `done` when a
   live, completed tattoo references it (`tattoo.sketch_id = id` AND the tattoo is completed by the
   exact `tattoo-api` rule — appointment `scheduled` AND passed, or manual `completed_at` not null),
   otherwise the stored `available` | `reserved`. `done` is never stored. A missing or soft-deleted id
   returns 404 `not_found`.
5. AC5: `GET /sketches` lists live (non-soft-deleted) sketches. Optional `?status=` filters by
   effective status (`available` | `reserved` | `done`, `done` computed as in AC4); optional `?q=`
   searches `title` and `tags` (case-insensitive, partial). A reserved sketch carries its
   `reservedForClientId`. Ordered newest-first (`created_at` desc).
6. AC6: `DELETE /sketches/{id}` soft-deletes (sets `deleted_at`), returns 204, and is idempotent;
   deleted rows are excluded from all reads.
7. AC7: The nullable `image_attachment_id` column round-trips and is preserved across updates; the
   presigned-R2 upload/attach/replace flow is the `sketch-photo` slice (out of scope here).
8. AC8: Every endpoint requires a valid `Authorization: Bearer` session and returns 401 `unauthorized`
   without one. Every error uses the shared `{"error": {"code","message","details"?}}` envelope.
9. AC9: `apps/mobile/src/api/sketches.ts` provides typed helpers over the existing `ApiClient` —
   `save` (PUT), `get`, `list` (optional `status` / `q`), `delete` — exposing `ApiError`
   `code`/`message`/`details`.
10. AC10: `./gradlew build` passes, including Testcontainers integration tests (Postgres) covering
    AC2–AC8. Mobile `npm run typecheck`, `npm run lint`, and `npm test` pass. CI is green.

## Technical Approach

Mirror the `tattoo` package end to end (`Tattoo` / `TattooController` / `TattooService` /
`TattooRepository` + `V11__tattoo.sql`), reusing everything in `common/`:

- **Entity & repo:** `sketch/Sketch.java` extends `common/SyncedEntity`. `SketchRepository` exposes
  live-only reads (`deleted_at is null`): `findLiveById`, and a list query with optional status/`q`
  filters. The effective-status/`done` computation joins `tattoo`: a sketch is `done` when
  `EXISTS (live tattoo t : t.sketch_id = sketch.id AND <tattoo completed predicate>)`. **Reuse the
  exact completed predicate from the tattoo-api list/`done` query** (appointment `scheduled` AND
  passed, or `completed_at is not null`) so sketch and tattoo stay consistent; read `tattoo` via
  `EntityManager`/native query (the cross-package pattern `requireLiveQuote` already uses), not a
  direct import.
- **Service:** `sketch/SketchService.java`. `save`/`get`/`delete` mirror `TattooService`, writing
  through `common/VersionedWrites.put(...)`. `view()` overlays the computed `done` status. `save`
  validates the reserved↔client rule and rejects `status = done` before the versioned write.
- **Controller:** `sketch/SketchController.java` — `PUT /sketches/{id}`, `GET /sketches/{id}`,
  `GET /sketches?status=&q=`, `DELETE /sketches/{id}`. A Bean-Validation `SketchInput` record DTO
  (`version?`, `title` ≤ 120, `tags?`, `notes?`, `status`, `reservedForClientId?`,
  `imageAttachmentId?`). Bearer-guarded like `TattooController`; errors flow through the existing
  `GlobalExceptionHandler`.
- **Schema:** `image_attachment_id` nullable FK to `attachment`; `reserved_for_client_id` nullable FK
  to `client`; the reserved↔client check and the `status` check live in the migration, which also adds
  the two deferred `sketch_id` FKs after a defensive orphan null-out.
- **Mobile:** `apps/mobile/src/api/sketches.ts` follows `src/api/tattoos.ts` over the existing
  `ApiClient` — typed request/response records and the four helpers.

## Out of Scope

- The image upload/attach/replace flow and presigned-R2 handling (sketch-photo spec) — only the
  nullable `image_attachment_id` column and its edit-preservation exist here.
- The owner Sketches library screen and client mode (sketch-library, client-mode specs) — no UI.
- Writing `quote_item.sketch_id` from the calculator / a sketch picker (calculator-quotes epic) — this
  spec only adds the column's FK.
- Recording client requests for sketch variations (data-model Decision #5 — not recorded).
- Multiple images per sketch; monthly income / My Data; everything phase 2.
- Delta/"changed since" sync (online-first per architecture.md).

## Standards Applied

- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch off main per
  spec, conventional commits scoped to the epic, PRs via the pr skill.

(`frontend/design-fidelity` does not apply — this spec ships no UI.)

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-12-30 | David Schwartzman | created | Initial shaping (backend resource + deferred sketch_id FKs; done computed via the tattoo-api predicate) | — |
| 2026-12-30 | David Schwartzman | corrected | AC3 field errors return **400** `validation_failed`, not 422 — the shared code the API already uses for field errors (`GlobalExceptionHandler`); kept the two-layer enforcement and `details.fields` shape | T6 |
