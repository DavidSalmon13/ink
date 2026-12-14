# Tasks — Tattoos Tab

> Epic: completed-tattoos
> Spec: 2026-12-13-tattoos-tab
> Branch: feat/completed-tattoos/tattoos-tab
> PR: https://github.com/DavidSalmon13/ink/pull/109

## Data layer

- [x] T1 Add features/tattoos/useClientTattoos.ts — query keys + list query (listTattoosByClient) + useDeleteTattoo mutation
- [x] T2 Add features/tattoos/useSaveTattoo.ts — save mutation with toast + validation_failed/version_conflict/network handling
- [x] T3 Add photo hook/handlers over uploadAndAttachTattooPhoto + removeTattooPhoto (verify/add image picker)

## UI

- [x] T4 Add features/tattoos/TattooRow.tsx — thumbnail/empty placeholder, title, meta line, status/upload row (per ClientCard.html .card.tat)
- [x] T5 Add features/tattoos/ClientTattoos.tsx — states ladder + list + add button + delete-confirm modal
- [x] T6 Add features/tattoos/TattooFormModal.tsx — manual historical tattoo (description + completedAt required, bodyPlacement/actualMinutes optional)
- [x] T7 Wire photo-upload UI (picker → upload → attach/replace/remove) into TattooRow
- [x] T8 Mount <ClientTattoos clientId={c.id} /> at ClientCard.tsx:225 and add features/tattoos/index.ts barrel
- [x] T9 Design-fidelity pass — compare against ClientCard.html/.ipad.html on simulator; record no-mockup deviations in spec Changelog

## Verification

- [x] T10 Write tests for the tattoos tab (list states, add-form validation, delete confirm, photo attach) (testing skill)
- [x] T11 Run QA against acceptance criteria (qa skill)
