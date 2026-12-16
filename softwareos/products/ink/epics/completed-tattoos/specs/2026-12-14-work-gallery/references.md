# References for Work Gallery

## Design

- **No `Gallery.html` mockup exists** in `design/pages/`. Per `frontend/design-fidelity`, the grid is
  built from the design-system reusing `design/pages/SketchLibrary.html` (the `.grid` /
  `.thumb.sq` square-thumbnail layout, `aspect-ratio: 1/1`, 3 columns) as the closest visual analog,
  plus the `tattoos-tab` iPad-grid breakpoint. The lightbox and empty state have no mockup and come
  from the `Modal` / `EmptyState` design-system components. Every such choice is flagged in the spec's
  Changelog.

## Related Specs

<!-- Populated by /shape-spec Step 4 (Pre-Flight Integrity Check). -->

- **[Related]** [app-shell](../../../foundation/specs/2026-11-16-app-shell/spec.md) — app-shell owns `apps/mobile/app/(tabs)/**`; this spec claims the specific file `apps/mobile/app/(tabs)/gallery.tsx` to replace its `PlaceholderScreen`. Kept separate, following the `calendar-view` / `calculator-preview` / `client-list` precedent (each claims its own tab file over app-shell's glob).
- **[Related]** [../2026-12-10-tattoo-api/spec.md](../2026-12-10-tattoo-api/spec.md) — the gallery **reads** the `tattoo` table and reuses its visible/"done" predicate (`GET /tattoos` AC6). No write, no ownership transfer.
- **[Related]** [../2026-12-10-tattoo-photo/spec.md](../2026-12-10-tattoo-photo/spec.md) — guarantees the one-photo-per-tattoo invariant the gallery relies on for "each photo exactly once".
- **[Related]** [../2026-12-13-tattoos-tab/spec.md](../2026-12-13-tattoos-tab/spec.md) — source of the reused `useTattooPhoto` presigned-url pattern and the iPad square-grid breakpoint.

## Similar Implementations

### Tattoos feature (mobile)

- **Location:** `apps/mobile/src/features/tattoos/`
- **Relevance:** feature folder structure (hooks + components + barrel), photo resolution, and the iPad
  responsive square grid to mirror.
- **Key patterns:** `useTattooPhoto.ts` (presigned download-url per attachment), `TattooRow.tsx`
  iPad `layout="grid"` 3-column pattern, `useClientTattoos.ts` React Query shape.

### Tattoo API (backend, read side)

- **Location:** `apps/api/src/main/java/app/ink/api/tattoo/`
- **Relevance:** the controller/service/repository read pattern and the visible/"done" query to reuse.
- **Key patterns:** `TattooController` Bearer guard, `TattooRepository` live-only reads + the visible
  list query (join `appointment`, `scheduled AND passed` OR `completed_at is not null`),
  `Appointment.isPassedAt` for the passed check.

### Typed mobile API client

- **Location:** `apps/mobile/src/api/tattoos.ts`
- **Relevance:** the shape for `apps/mobile/src/api/gallery.ts` — typed records + helpers over
  `ApiClient`, surfacing `ApiError`.

### Attachment download URLs

- **Location:** `apps/mobile/src/api/attachments.ts` (`fetchDownloadUrl`), `GET /attachments/{id}/download-url`
- **Relevance:** the per-photo presigned download-url flow the gallery cells reuse.

### Visual analog (design)

- **Location:** `design/pages/SketchLibrary.html`
- **Relevance:** the `.grid` 3-column `grid-template-columns: repeat(3, minmax(0,1fr))` + `.thumb.sq`
  `aspect-ratio: 1/1` square-thumbnail layout the gallery grid copies (there is no gallery mockup).
