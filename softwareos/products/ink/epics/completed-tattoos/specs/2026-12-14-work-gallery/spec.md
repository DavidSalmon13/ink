# Work Gallery

> Epic: ../../epic.md
> Status: in-progress
> Branch: feat/completed-tattoos/work-gallery
> Covers: GET /gallery, apps/api/src/main/java/app/ink/api/gallery/**, apps/mobile/src/api/gallery.ts, apps/mobile/src/features/gallery/**, apps/mobile/app/(tabs)/gallery.tsx

## Overview

Fourth and final slice of the Completed Tattoos & Gallery epic — the automatic work gallery. It adds a
read-only computed endpoint, `GET /gallery`, returning every completed tattoo that has a photo (each
photo exactly once, never with a price), and turns `apps/mobile/app/(tabs)/gallery.tsx` — today a
`PlaceholderScreen` reached from Home's "עוד" grid — into a real square-thumbnail grid with a
full-screen photo viewer. No new table: the gallery is derived data computed on read, per
`architecture.md`. It reads the `tattoo` resource shipped by `tattoo-api` and the photos attached by
`tattoo-photo`; it adds no tattoo/appointment code and no upload flow of its own.

There is no `Gallery.html` mockup in `design/`; the grid is built from the design-system reusing the
`SketchLibrary.html` square-thumbnail grid as the visual analog and the `tattoos-tab` iPad-grid
breakpoint — recorded as a deviation in the Changelog, per the `tattoos-tab` precedent.

## Goals & User Stories

- As the artist, I open the gallery from Home and see all my photographed completed work in a grid,
  each photo exactly once, newest first, with no prices anywhere.
- As the artist, tapping a photo opens it full-screen; closing returns me to the grid where I was.
- As the artist, before I have any photographed completed work, the gallery shows a friendly empty
  state rather than a blank screen.

## Acceptance Criteria

1. AC1: `GET /gallery` returns every **live, completed** tattoo that **has a photo** — one entry per
   tattoo, so each photo appears exactly once — excluding soft-deleted tattoos, tattoos with no
   `photo_attachment_id`, and appointment-linked tattoos whose appointment is in the future or
   cancelled. "Completed" reuses the exact tattoo-api rule (appointment-linked done = `scheduled` AND
   passed via `Appointment.isPassedAt`; manual = `completed_at` is not null) — not re-derived. Ordered
   by effective completion time (appointment end, or `completed_at`) descending.
2. AC2: Each entry carries `tattooId`, `clientId`, the photo `attachmentId`, and the effective
   `completedAt` — enough to render the grid and resolve the photo. The payload contains **no monetary
   field** (epic invariant).
3. AC3: `GET /gallery` requires a valid `Authorization: Bearer` session and returns 401 `unauthorized`
   without one; every error uses the shared `{"error": {"code","message","details"?}}` envelope — per
   the `api-conventions` spec.
4. AC4: `apps/mobile/src/api/gallery.ts` provides a typed `listGallery(api)` helper over the existing
   `ApiClient`, returning typed `GalleryItem[]` and exposing `ApiError` `code`/`message`/`details` —
   mirroring `src/api/tattoos.ts`.
5. AC5: The gallery screen (`apps/mobile/app/(tabs)/gallery.tsx`, replacing the placeholder) renders a
   responsive square-thumbnail grid: 3 columns on iPhone matching the `SketchLibrary.html` `.grid` /
   `.thumb.sq` pattern (`aspect-ratio: 1/1`, token spacing), widening on iPad per the `tattoos-tab`
   iPad-grid width breakpoint. No mockup exists — built from the design-system; recorded in the
   Changelog.
6. AC6: Each cell resolves its photo via the existing per-attachment presigned download-url flow
   (`fetchDownloadUrl` / the `useTattooPhoto` pattern), showing the image once the URL resolves and a
   neutral placeholder while loading or on error.
7. AC7: Tapping a cell opens a full-screen photo viewer (lightbox) over the grid; dismissing returns to
   the grid with scroll position preserved. No mockup — built from the design-system `Modal`; recorded
   in the Changelog.
8. AC8: Loading, error (with retry), and empty states render per the quotes/tattoos states ladder; the
   empty state (no mockup) reads a Hebrew message built from `EmptyState`. Recorded in the Changelog.
9. AC9: No prices appear anywhere in the gallery (epic invariant). RTL throughout: logical start/end
   only, numbers/dates in isolated-LTR, light + dark via paired tokens, 44px minimum touch targets,
   styles only from `tokens.json` — per `frontend/design-fidelity`.
10. AC10: `./gradlew build` passes, including a Testcontainers integration test covering AC1–AC3 (each
    photo once; excludes no-photo / future / cancelled / soft-deleted; no price field; auth). Mobile
    `npm run typecheck`, `npm run lint`, and `npm test` pass. CI is green.

## Technical Approach

**API — new `gallery/` package** (read-only; mirrors the read side of `tattoo/`, reuses `common/`):
- `gallery/GalleryController.java` — `GET /gallery`, Bearer-guarded like `TattooController`; errors flow
  through the existing `GlobalExceptionHandler`.
- `gallery/GalleryService.java` + a query (repository or `EntityManager` JPQL/native) joining `tattoo`
  and `attachment`: live tattoos (`deleted_at is null`) with a non-null `photo_attachment_id`, whose
  linked appointment is `scheduled` AND passed (`start_at + duration_minutes < now`) OR whose
  `completed_at is not null`, ordered by effective completion desc. **Reuse the exact visible/"done"
  predicate from the tattoo-api list query (AC6)** so gallery and per-client stay consistent.
- `gallery/GalleryItem` DTO (record): `tattooId`, `clientId`, `attachmentId`, `completedAt` (effective).
  No price field. No table and no migration — derived on read, per `architecture.md`.
- Reads the `tattoo` table owned by `tattoo-api`; adds no tattoo/appointment files. The read-dependency
  is recorded in `references.md`.

**Mobile:**
- `apps/mobile/src/api/gallery.ts` — typed `GalleryItem` + `listGallery(api)` over `ApiClient`,
  mirroring `src/api/tattoos.ts`.
- `apps/mobile/src/features/gallery/` — `useGallery.ts` (React Query `useQuery` + `galleryKey`);
  `GalleryGrid.tsx` (responsive square-thumbnail grid: `SketchLibrary` analog + the `tattoos-tab` iPad
  breakpoint); `GalleryCell.tsx` (reuses the `useTattooPhoto` presigned-url pattern — share it if the
  extraction is cheap, otherwise mirror it); `PhotoLightbox.tsx` (full-screen viewer from `Modal`);
  states ladder (loading/error-with-retry/empty); `index.ts` barrel.
- `apps/mobile/app/(tabs)/gallery.tsx` — replace `PlaceholderScreen` with `<GalleryGrid />`. This spec
  claims this file (app-shell relationship recorded in `references.md`), following the
  `calendar-view` / `calculator-preview` / `client-list` precedent.

Display rules: `completedAt` is the server's effective completion time; the list arrives newest-first;
no field in the payload or UI is monetary.

## Out of Scope

- Prices / income anywhere (epic invariant).
- Per-client tattoo lists (`tattoos-tab`) and the photo upload/attach/replace flow (`tattoo-photo`) —
  the gallery is read-only and agnostic about how photos got attached.
- Filtering, search, or sort controls — the grid is newest-first only.
- Server-side batched/bulk presigned URLs — per-photo resolution is reused; batching is a future
  optimization if the grid grows.
- Navigating from a gallery photo to its client card — lightbox only this slice.
- Client mode and the sketch library (roadmap #6, its own epic).
- Multiple photos per tattoo and healing tracking (out per roadmap).

## Standards Applied

- [frontend/design-fidelity](../../../../../../standards/frontend/design-fidelity.md) — grid built from
  the design-system with no mockup (SketchLibrary analog + tattoos-tab iPad breakpoint); every no-mockup
  element flagged in the Changelog; RTL, paired light/dark tokens, 44px targets.
- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch off main per spec,
  conventional commits scoped to the epic, PR via the pr skill.

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-12-14 | David Schwartzman | created | Initial shaping (Both). No Gallery.html mockup — grid built from design-system (SketchLibrary analog + tattoos-tab iPad breakpoint); lightbox + empty state have no mockup | — |
| 2026-12-16 | David Schwartzman | deviation | No-mockup choices made during build: grid is the `SketchLibrary` `.thumb.sq` analog at 3 columns on iPhone, widened to 5 on iPad (the `tattoos-tab` 768 breakpoint); the lightbox is the design-system `Modal` (centered card over the scrim, not an edge-to-edge viewer); loading/error/empty use the shared `LoadingState`/`ErrorState`/`EmptyState` ladder with Hebrew wording "עדיין אין עבודות בגלריה" (empty) and "לא הצלחנו לטעון את הגלריה" (error) | T5, T6 |
