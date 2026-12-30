# Sketch Library & Client Mode — Tech Plan

> Epic: epic.md · Product: ../../mission.md

## Approach

The API owns a new `sketch` table and its CRUD, following the `api-conventions` spec (versioned
writes, soft delete, idempotent UUID writes) and mirroring the `tattoo` / `client` modules. One
image per sketch reuses the existing `Attachment` + presigned-R2 flow (`kind = sketch`), exactly like
`tattoo-photo`. A DB check constraint enforces that `reserved_for_client_id` is present iff `status =
reserved`, matching data-model Decision #6.

A sketch's **done** state is derived, not manually set: a sketch is done when a live, completed
tattoo references it via `tattoo.sketch_id`. The stored `status` then only distinguishes `available`
vs `reserved`; **done** is computed on read by joining `tattoo` and reusing the exact tattoo "done"
predicate (`appointment passed` OR manual `completed_at`) — the same rule the gallery and client
money summary already share. This keeps it consistent and never stale, per `architecture.md` ("derived
data computed on read, never stored"). (Alternative — flipping a stored status in the tattoo save
path — is rejected in Risks below.)

Now the table exists, the previously FK-less `quote_item.sketch_id` and `tattoo.sketch_id` references
get real foreign keys (nullable, `on delete set null` or restrict — decided in the migration spec),
with the existing-row backfill handled.

**Mobile:** a typed `sketch` API client + React Query hooks; the owner **Sketches** screen replacing
the `app/(tabs)/sketches.tsx` placeholder — a searchable, status-segmented square-thumbnail grid with
an upload flow (image picker → presigned PUT → save), reserve-for-client, edit and delete, per
`SketchLibrary.html`. **Client mode** is an app-local mode with no server concept: entered from the
library's "מצב לקוח" row, it renders the sketches grid with client names and every price stripped, no
tab bar and no navigation to any other route, and is left only via a successful Face ID / passcode
check — reusing the foundation app-lock primitive (`expo-local-authentication`), not a new one.

## Architecture Impact

- **New Flyway migration `V12__sketch.sql`** (V11 is the latest applied; **V8 was skipped — do not
  reuse it**) for the `sketch` table + the `quote_item` / `tattoo` FK additions. **Append-only**: never
  edit a shipped migration (the Dec 9 production crash came from editing V3/V7).
- Reuses `Attachment` + Cloudflare R2 presigned URLs; **no new infra**.
- **Client mode is a security boundary** (architecture gotcha): it must not be able to reach any other
  route and leaving it requires authentication. Reuse the foundation lock; test the boundary.
- Adds a real **Sketches tab** (the mockups show סקיצות in the tab bar) in place of today's
  placeholder — an app-shell touch, coordinated the way the calendar / gallery screens claimed their
  own `(tabs)` files (`calendar-view` / `work-gallery` precedent).

## Risks & Unknowns

- **done: computed vs stored.** Prefer computed-on-read (join `tattoo`, reuse the tattoo "done" rule)
  for consistency with the gallery/income derived-data rule; confirm it performs on the grid and that
  the predicate is reused, not re-derived.
- **FK backfill.** Existing `quote_item` / `tattoo` rows may already carry a `sketch_id` with no
  matching `sketch` (they were free references). Adding a FK requires those to be null or valid —
  decide between a nullable FK + validation and a one-time cleanup in the `V12` migration spec.
- **Client-mode name leakage.** The owner list shows the reserved-for client's name; client mode must
  not. Decide between a mode-aware / name-free list DTO (safer — the name never reaches the device in
  client mode) and hiding the field client-side (simpler but leaks it in the payload). Lean name-free.
- **Client-mode robustness.** Must survive app backgrounding + re-lock, deep links, and the iPad split
  layout without any route escape. Highest-risk area — exercise it explicitly in QA.
- **Latest migration number** is V12 at shaping time; re-confirm against `apps/api/.../db/migration`
  before writing it, since other branches may land a migration first.

## Candidate Specs

- **`sketch-api`** — the `sketch` table migration (`V12`, incl. the `quote_item` / `tattoo` FKs), CRUD
  per `api-conventions`, the reserved-requires-client check constraint, and the computed **done**
  derivation. The backend foundation the rest read through. *(Shape this first.)*
- **`sketch-photo`** — attach / replace the one sketch image via the presigned-R2 `Attachment` flow
  (`kind = sketch`). May fold into `sketch-api` if small (as `tattoo-photo` was kept separate from
  `tattoo-api`).
- **`sketch-library`** — the owner Sketches tab: searchable, status-filtered thumbnail grid, upload,
  reserve-for-client, edit / delete. Cites `SketchLibrary.html`.
- **`client-mode`** — the locked, sketches-only, no-names / no-prices view entered from the library and
  left only with Face ID / passcode; the security boundary. Cites `ClientMode.html`.
