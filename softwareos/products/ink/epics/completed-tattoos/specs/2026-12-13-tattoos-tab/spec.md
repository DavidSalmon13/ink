# Tattoos Tab

> Epic: ../../epic.md
> Status: in-progress
> Branch: feat/completed-tattoos/tattoos-tab
> Covers: apps/mobile/src/features/tattoos/**

## Overview

Third slice of the Completed Tattoos & Gallery epic. The client-card Tattoos tab — today a bare
placeholder — becomes a working view of a client's completed work: it lists their visible tattoos
(done appointment-linked + manual historical), lets the artist add a historical/no-appointment tattoo
by hand with an optional actual duration, and attach/replace/remove the one photo per tattoo. It is a
**frontend-only** slice built on the already-merged `tattoo-api` and `tattoo-photo` endpoints via the
existing `apps/mobile/src/api/tattoos.ts` client; it adds no backend code and owns no routes.

Epic tech plan exists (tech-plan.md); its "list done/**pending**" wording is intentionally narrowed
here — the API only exposes *visible* (done + manual) tattoos, and the ClientCard mockup shows no
pending section, so pending listing is Out of Scope (see below).

## Goals & User Stories

- As the artist, I open a client's card and see their tattoos listed (done + any manual historical
  ones), newest first, each with its photo or a photo-upload affordance.
- As the artist, I can add a tattoo I did before the app existed (no appointment) by hand, so the
  client's history is complete.
- As the artist, I can optionally record the actual duration when adding a manual tattoo.
- As the artist, I can attach, replace, or remove the single photo for a tattoo from this tab.
- As the artist, I can delete a manual tattoo I added by mistake.

## Acceptance Criteria

1. The Tattoos tab lists the client's visible tattoos (done appointment-linked + manual), newest first
   by effective completion time, matching the `ClientCard.html` `.card.tat` row: 76px thumbnail (photo
   or dashed empty placeholder), title = `description`, muted meta line `bodyPlacement · date · duration`.
2. A done tattoo that has a photo shows the status row `בוצע · מופיע בגלריה` (green `StatusDot` + text
   label, never colour alone). A tattoo with no photo shows the `העלאת תמונה` affordance in place of the
   status row.
3. Loading, error (with retry), and empty states render per the quotes-tab states ladder; the empty
   state reads `עדיין אין קעקועים`. (Empty state has no mockup — built from `EmptyState`; recorded in
   Changelog.)
4. An add-tattoo affordance opens `TattooFormModal` to create a **manual** tattoo: `description`
   required, `completedAt` (date) required, `bodyPlacement` and `actualMinutes` optional. On save the
   new tattoo appears in the list and the tab count updates. (Form has no mockup — built from
   `Field`/`Modal`/`Button`; recorded in Changelog.)
5. Server `validation_failed` maps to inline Hebrew field messages; `version_conflict` reseeds the
   form from the returned current version; network errors show a Hebrew toast — mirroring the
   client/quote form behaviour.
6. The photo-less `העלאת תמונה` affordance lets the artist pick an image, which uploads to R2 and
   attaches as the one photo via `uploadAndAttachTattooPhoto`. A tattoo with a photo can have it
   replaced or removed (`removeTattooPhoto`); replacing swaps the image. The one-photo-per-tattoo
   invariant and its 409 are surfaced as a Hebrew toast.
7. `actualMinutes`, when present, displays in the meta line as `N דק׳`; when absent the duration
   segment is omitted. It is editable only on manual tattoos (via the add form). Appointment-linked
   tattoos show their data read-only.
8. A manual tattoo can be deleted via a confirm modal (secondary `ביטול` / destructive `מחיקה`),
   mirroring quote deletion; the list refreshes afterwards. Appointment-linked tattoos are not
   deletable from this tab. (Delete affordance has no mockup — recorded in Changelog.)
9. No prices appear anywhere in the tab (epic invariant). RTL throughout: logical start/end only,
   numbers/dates/durations in isolated-LTR `<Text>`/`<Field ltr>`, light + dark via paired tokens,
   44px minimum touch targets, styles only from `tokens.json` — per frontend/design-fidelity.

## Technical Approach

Create `apps/mobile/src/features/tattoos/` mirroring `features/quotes/`:

- `useClientTattoos.ts` — React Query `useQuery` over `listTattoosByClient(api, clientId)` with a
  `tattooListKey(clientId)`; plus `useDeleteTattoo()` mutation (over `deleteTattoo`) invalidating the
  list. `api` from `useApiClient()`.
- `useSaveTattoo.ts` — `useMutation` over `saveTattoo(api, id, input)`; on success toast + seed detail
  cache + invalidate list; on error branch on `ApiError` code (`version_conflict` / `validation_failed`
  / `NetworkError`) with Hebrew toasts — mirror `useSaveQuote.ts`.
- Photo flow — a small hook/handlers over `uploadAndAttachTattooPhoto` + `removeTattooPhoto` that
  invalidate the list on success. Verify an image-picker utility exists (expo-image-picker); if not,
  add a minimal picker wrapper.
- `TattooRow.tsx` — `Card` with thumbnail/empty placeholder, title, meta line, status/upload row,
  built to the `ClientCard.html` `.card.tat` layout. Manual rows carry a trailing delete `IconButton`.
- `ClientTattoos.tsx` — states ladder, list map, add button, delete-confirm `Modal`.
- `TattooFormModal.tsx` — `ClientFormModal` pattern: mint a device UUID once, required `description` +
  `completedAt`, optional `bodyPlacement` + `actualMinutes`, inline validation, save via `useSaveTattoo`.
- `index.ts` — barrel (component, hooks, keys, messages).
- Wire-in: replace the placeholder at `ClientCard.tsx:225` with `<ClientTattoos clientId={c.id} />`
  (a single-line cross-spec touch to the `client-card`-owned file, not claimed as ownership).

Display rules from the data: `done` is server-computed on each `Tattoo`; duration shows only when
`actualMinutes != null`; the list is already ordered newest-first by the API.

## Out of Scope

- **Listing pending/future appointment tattoos.** `GET /tattoos?clientId=` excludes future/cancelled
  appointment tattoos; adding a pending filter is a `tattoo-api` (backend) change, deferred.
- **Recording `actualMinutes` on done appointment-linked tattoos.** `PUT /tattoos/{id}` only sets it on
  manual tattoos; a write path for server-owned tattoos is a `tattoo-api` change, deferred.
- The automatic work gallery (`work-gallery` slice).
- Any pricing or income display (epic invariant).

## Standards Applied

- [frontend/design-fidelity](../../../../../../standards/frontend/design-fidelity.md) — tab copies
  `ClientCard.html`/`.ipad.html`; no-mockup states built from existing components and flagged.
- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch, conventional
  commits scoped to the epic, PR via the pr skill.

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-12-13 | David Schwartzman | created | Initial shaping (frontend-only; add-form/empty-state/delete have no mockup — built from design-system) | — |
| 2026-12-13 | David Schwartzman | deviation | TattooRow fidelity gaps vs `ClientCard.html`: (1) meta date omitted for appointment-linked tattoos — the API returns `completedAt = null` for them (effective date is server-side ordering only), so only manual tattoos show a date (owner-approved during T4); (2) no camera/upload glyph in the Icon set, so the empty-thumb placeholder and "העלאת תמונה" button use `plus`; (3) the green "בוצע" status uses `StatusDot status="available"` (green) since the `done` token is red and StatusDot takes no custom colour, and `src/ui` is out of this spec's covers | T4 |
| 2026-12-14 | David Schwartzman | deviation | T9 design-fidelity pass (code-level): iPhone `.card.tat` row is faithful; row gap uses `spacing.md` (12px) vs the mockup's 14px and the meta gap uses `spacing.xxs` (2px) vs 3px — token snapping per design-fidelity ("use tokens, not hard-coded px"). iPad `.tgrid` 3-column layout implemented in `TattooRow` (`layout="grid"`, full-width 150px thumbnail-on-top) + `ClientTattoos` (width-breakpoint `WIDE_MIN_WIDTH`=768, measured 3-col grid); the manual-tattoo delete has no mockup in the grid cell, so it rides the title line. Delete affordance remains per the earlier no-mockup note. | T9 |
| 2026-12-14 | David Schwartzman | waiver | T9 "Done means #3" (side-by-side simulator screenshot) waived in setup mode — implemented on Windows with no iOS simulator; ticked on code-level comparison against `ClientCard.html` / `ClientCard.ipad.html`. On-device/iPad screenshot verification deferred to QA (T11) on a Mac. | T9 |
