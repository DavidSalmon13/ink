# References for Tattoos Tab

## Related Specs

<!-- Populated by /shape-spec Step 4 (Pre-Flight Integrity Check). -->

- **[Related]** [../2026-12-10-tattoo-api/spec.md](../2026-12-10-tattoo-api/spec.md) — this tab consumes
  its `GET /tattoos?clientId=`, `PUT /tattoos/{id}`, `DELETE /tattoos/{id}` and the mobile client in
  `apps/mobile/src/api/tattoos.ts`. Kept separate: tattoo-api owns the backend + API client; this slice
  owns only the frontend tab under `apps/mobile/src/features/tattoos/**` and does not modify the client.
- **[Related]** [../2026-12-10-tattoo-photo/spec.md](../2026-12-10-tattoo-photo/spec.md) — the photo
  affordance consumes its `PUT/DELETE /tattoos/{id}/photo` via `uploadAndAttachTattooPhoto` /
  `removeTattooPhoto`. Kept separate: tattoo-photo owns the photo endpoints; this slice owns the
  upload UI.

_None dismissed._

## Design

- `design/pages/ClientCard.html` (iPhone) — the client card with the Tattoos tab: `.card.tat` list
  rows (76px thumbnail or dashed empty placeholder, title, `bodyPlacement · date · duration` meta,
  `בוצע · מופיע בגלריה` status / `העלאת תמונה` affordance), tab strip with counts, helper text.
- `design/pages/ClientCard.ipad.html` (iPad landscape) — split view; list uses a 3-column `.tgrid`;
  list sidebar carries the `אין עדיין קעקועים` text.
- **No mockup** for: the add-historical-tattoo form, the per-client (detail-panel) empty state, the
  actual-minutes input, or the manual-tattoo delete affordance. Per design-fidelity these are built
  from existing design-system components/tokens and the deviation recorded in the spec Changelog.

## Similar Implementations

### Quotes tab (primary template)

- **Location:** `apps/mobile/src/features/quotes/` — `ClientQuotes.tsx`, `QuoteRow.tsx`,
  `useClientQuotes.ts`, `useSaveQuote.ts`, `index.ts`.
- **Relevance:** the exact shape this tab mirrors — a `{ clientId }` feature component embedded in the
  client card.
- **Key patterns:** React Query list hook + query keys; the loading → error(retry) → empty → list
  states ladder; `Pressable`+`Card` row with title/meta; delete-with-confirm `Modal`; save mutation
  with toast + `version_conflict`/`validation_failed`/`NetworkError` branching; feature barrel.

### Client form modal

- **Location:** `apps/mobile/src/features/clients/ClientFormModal.tsx`.
- **Relevance:** template for `TattooFormModal` (manual historical tattoo).
- **Key patterns:** mint a device UUID once with `useState(() => id ?? Crypto.randomUUID())`; track
  `version`; `Values` + per-field `errors`; map server `validation_failed` `details.fields` to inline
  Hebrew messages; `version_conflict` reseed; `Modal` footer `[ביטול, שמירה]`; keyed-mount-per-open
  (`editKey`) opening pattern from `ClientCard.tsx`.

### Tab strip + API client

- **Location:** `apps/mobile/src/ui/Tabs.tsx` (generic strip; parent owns body switching),
  `apps/mobile/src/api/tattoos.ts` (all functions this tab consumes),
  `apps/mobile/src/features/clients/card/ClientCard.tsx` (host; placeholder at line 225,
  `tattooCount` already wired into the tab label).
