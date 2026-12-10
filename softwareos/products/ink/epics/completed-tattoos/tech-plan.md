# Completed Tattoos & Gallery — Tech Plan

> Epic: epic.md · Product: ../../mission.md

## Approach

The API owns a new `tattoo` table and its CRUD, following the `api-conventions` spec (versioned
writes, soft delete, idempotent UUID writes). Auto-creation hooks into the existing appointment
save path: one tattoo per quote item, or one if the appointment has no quote — idempotent on
re-save. A tattoo's "done" state is computed from its appointment's passed state (reusing the
appointment module's Asia/Jerusalem logic) and is never stored; manually-created tattoos carry
their own `completedAt`. Photos reuse the existing `Attachment` + presigned-R2 flow
(`kind = tattoo_photo`). The gallery is a read-only computed query (completed tattoos that have a
photo, each photo exactly once), not a table. The mobile app adds a Tattoos tab on the client card
and an automatic gallery screen.

## Architecture Impact

- New Flyway migration (V10 or later — V9 was `appointment`) for the `tattoo` table, matching the
  `Tattoo` entity in `data-model.md`.
- Modifies the appointment save path in `apps/api/.../appointment/**` (owned by the **done**
  `appointment-api` spec) to upsert tattoo rows — a deliberate cross-spec touch; `/shape-spec`'s
  Pre-Flight Integrity Check will surface it and the `tattoo-api` spec records the relationship.
- Reuses `Attachment` + Cloudflare R2 presigned URLs; no new infra.
- `tattoo.sketchId` stays nullable with no FK until the sketch-library epic adds the table,
  following the `quote_item.sketch_id` precedent.
- Gallery is a computed view/query (no new table); derived data is computed on read, per architecture.md.

## Risks & Unknowns

- Editing the done appointment module to add tattoo creation — coordinate carefully so the
  appointment-api contract and tests stay green.
- Re-save idempotency: when a quote item is removed from an appointment on edit, decide what
  happens to its already-created tattoo (likely soft-delete the orphan) — resolve in `tattoo-api`.
- The "done" computation must match the appointment's "passed" computation exactly (same
  Asia/Jerusalem rule) — reuse, don't re-derive.
- Gallery implies N presigned GET URLs for N photos; may need batching for a smooth grid.

## Candidate Specs

- `tattoo-api` — the `tattoo` table migration + CRUD, auto-creation on appointment save
  (idempotent), and the computed "done" derivation. Backend foundation the rest read through.
- `tattoo-photo` — attach/replace one photo per tattoo via the presigned-R2 `Attachment` flow
  (`kind = tattoo_photo`).
- `tattoos-tab` — the client-card Tattoos tab: list done/pending tattoos, add a manual historical
  tattoo, record `actualMinutes`.
- `work-gallery` — the automatic gallery: computed query (completed + has photo, each once) plus a
  mobile grid screen, no prices.
