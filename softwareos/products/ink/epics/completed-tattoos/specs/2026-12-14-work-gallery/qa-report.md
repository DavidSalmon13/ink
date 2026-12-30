# QA Report — Work Gallery

> Spec: spec.md
> Date: 2026-12-16 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | `GET /gallery` returns every live, completed, photographed tattoo once; excludes no-photo / future / cancelled / soft-deleted; reuses the tattoo-api done rule; newest-first | pass | `GalleryService.java:27-44` (SQL reusing the `scheduled AND passed` OR `completed_at` predicate + `photo_attachment_id is not null`, `deleted_at is null`, order by effective completion desc); `GalleryIT.returnsPhotographedManualAndPassedAppointmentTattoosEachExactlyOnceNewestFirst`, `.excludesTattoosWithoutAPhoto`, `.excludesFutureCancelledAndSoftDeletedTattoos` — green |
| AC2 | Each entry carries `tattooId`, `clientId`, `attachmentId`, `completedAt`; no monetary field | pass | `GalleryItem.java` (record, 4 fields, no price); `GalleryIT.eachEntryCarriesIdsAndCompletedAtAndNoMonetaryField` asserts `keySet` is exactly those four keys |
| AC3 | Bearer required; 401 `unauthorized`; shared error envelope | pass | `GalleryController.java` is under the global filter; `SecurityConfig.java:28-29` writes `unauthorized`/401; `GalleryIT.requiresTheOwnerTokenAndAnswers401Unauthorized` asserts status + `error.code="unauthorized"` + `message` |
| AC4 | `gallery.ts` typed `listGallery(api)` → `GalleryItem[]`, surfacing `ApiError` | pass | `apps/mobile/src/api/gallery.ts:21-23` (`api.apiFetch<GalleryItem[]>`); `useGallery.test.tsx` (success + isError paths) |
| AC5 | Responsive square grid: 3 cols iPhone (SketchLibrary `.thumb.sq`, `aspect-ratio 1/1`, token spacing), 5 on iPad @768 | pass | `GalleryGrid.tsx:12-16,31-35` (cols 3/5, `WIDE_MIN_WIDTH=768`, `gap: spacing.md`); `GalleryCell.tsx:24-30` (`aspectRatio:1`, `radii.sm`, `surfaceAlt`); `GalleryGrid.test` renders one cell per item |
| AC6 | Cell resolves photo via the presigned download-url flow; neutral placeholder while loading/error | pass | `GalleryCell.tsx:21-39` (`useTattooPhotoUrl`, `surfaceAlt` box until `photo.data`) — inspection |
| AC7 | Tap opens full-screen lightbox over the grid; dismiss returns with scroll preserved | pass | `PhotoLightbox.tsx` (design-system `Modal`, `resizeMode=contain`); `GalleryGrid.tsx:84-95` renders it as a sibling over the mounted `ScrollView` (scroll offset preserved); `GalleryGrid.test.opens the lightbox for the tapped photo` |
| AC8 | Loading / error-with-retry / empty states per the quotes/tattoos ladder; Hebrew empty state | pass | `GalleryGrid.tsx:46-66` (`LoadingState` / `ErrorState onRetry` / `EmptyState "עדיין אין עבודות בגלריה"`); `GalleryGrid.test` — all three states, retry calls `refetch` |
| AC9 | No prices anywhere; RTL logical props, paired light/dark tokens, 44px targets, tokens only | pass | No monetary field in payload or UI (`GalleryItem`, `GalleryCell` carries only the image); `GalleryGrid`/`GalleryCell` use logical `flexDirection`/`gap`/`width` and `useTheme` tokens only; thumbnail Pressable and design-system Button/Modal targets ≥ 44px — inspection. (Isolated-LTR clause is N/A: the gallery UI renders no numbers or dates.) |
| AC10 | `./gradlew build` green incl. Testcontainers AC1–AC3; mobile typecheck/lint/test green; CI green | pass | `./gradlew build` BUILD SUCCESSFUL (incl. `GalleryIT`); mobile `tsc --noEmit` clean, `expo lint` 0 errors, `jest` 378 pass. CI not yet run (no PR) — see Notes. |

## Checks Run

- build (api): `./gradlew build` — pass (BUILD SUCCESSFUL; one transient `AttachmentIT` s3mock container-readiness timeout on cold Docker cleared on a warm-Docker re-run — unrelated to this spec)
- lint (mobile): `npm run lint` (`expo lint`) — pass (0 errors; 4 warnings, `require()`-in-mock, 2 pre-existing + 2 in `GalleryGrid.test.tsx` matching the existing `AppointmentEditorModal.test` pattern)
- typecheck (mobile): `npm run typecheck` (`tsc --noEmit`) — pass
- tests (mobile): `npm test` (`jest`) — pass (378 passed; one `QuotePickerField` failure under CPU contention with the concurrent gradle build passed 5/5 when re-run in isolation)
- tests (api): `GalleryIT` — pass (ran green in isolation and within the full build)

## Issues Found

(none blocking.)

## Notes

- **Changelog gap (low):** the spec Changelog's 2026-12-16 deviation row records the no-mockup grid columns, the `Modal` lightbox and the states-ladder wording, but not the screen chrome added in T7 — the scrollable, safe-area-inset screen and the `title1` "גלריית עבודות" heading `GalleryGrid` now owns (it became the self-contained screen body, per the `ClientsList` precedent, since the spec makes `gallery.tsx` literally `<GalleryGrid />`). Per `frontend/design-fidelity` every no-mockup element should be flagged. Worth a one-line `/spec-changes` Changelog addition; not a behavioral defect.
- **AC10 "CI is green" not yet verifiable:** no PR/push exists for this branch, so CI has not run. All local checks are green. Open the PR (pr skill) to satisfy the CI clause.
- **Testcontainers needs Docker:** `GalleryIT` (and the other `*IT` tests) require a running Docker daemon. On a cold Docker Desktop the `adobe/s3mock` image's HTTP readiness probe can time out (`AttachmentIT`); re-running on a warm daemon clears it.
- No PR recorded in `tasks.md` yet — expected at this stage; the pr skill records it.
