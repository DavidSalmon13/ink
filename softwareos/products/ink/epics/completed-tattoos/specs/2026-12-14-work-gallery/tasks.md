# Tasks — Work Gallery

> Epic: completed-tattoos
> Spec: 2026-12-14-work-gallery
> Branch: feat/completed-tattoos/work-gallery
> PR: https://github.com/DavidSalmon13/ink/pull/110

## API

- [x] T1 Save spec documentation (spec.md, tasks.md, standards.md, references.md) + update epic.md & specs.index.yml
- [x] T2 Add `gallery/` package: `GalleryController` (`GET /gallery`, Bearer-guarded), `GalleryService` + join query (live + has-photo + completed, each once, newest-first), `GalleryItem` DTO (no price) — `apps/api/src/main/java/app/ink/api/gallery/**`

## Mobile

- [x] T3 Add typed client `apps/mobile/src/api/gallery.ts` — `GalleryItem` + `listGallery(api)` over `ApiClient`
- [x] T4 Add `features/gallery/useGallery.ts` — React Query `useQuery` + `galleryKey`
- [x] T5 Build `GalleryGrid.tsx` + `GalleryCell.tsx` — responsive square grid (SketchLibrary analog + tattoos-tab iPad breakpoint); cell resolves its photo via the `useTattooPhoto` presigned-url pattern
- [x] T6 Add `PhotoLightbox.tsx` (full-screen viewer) + states ladder (loading / error+retry / empty) + `index.ts` barrel
- [x] T7 Replace the placeholder in `apps/mobile/app/(tabs)/gallery.tsx` with `<GalleryGrid />`

## Verification

- [x] T8 Write tests (testing skill): API Testcontainers for AC1–AC3 (each photo once; excludes no-photo/future/cancelled/soft-deleted; no price; auth) + mobile jest for `useGallery`/grid
- [x] T9 Run QA against acceptance criteria (qa skill)
