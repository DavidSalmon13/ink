# QA Report — Tattoos Tab

> Spec: spec.md
> Date: 2026-12-14 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | Lists visible tattoos newest-first as the `.card.tat` row (76px thumb/empty placeholder, title=`description`, `bodyPlacement · date · duration` meta) | pass | test `client-tattoos` "lists the client tattoos newest-first as the API returns them"; `TattooRow.tsx:33-98` |
| AC2 | Photo → `בוצע · מופיע בגלריה` (green `StatusDot` + label); no photo → `העלאת תמונה` | pass | test "shows the done status for a tattoo with a photo and the upload affordance for one without"; `TattooRow.tsx:76-87` |
| AC3 | Loading / error(retry) / empty states; empty reads `עדיין אין קעקועים` | pass | tests "shows the loading state", "shows the empty state", "shows an error state with retry, and recovers on retry"; `ClientTattoos.tsx:79-90` |
| AC4 | Add affordance opens `TattooFormModal`; `description`+`completedAt` required, `bodyPlacement`+`actualMinutes` optional; new tattoo appears + tab count updates | pass | tests "keeps שמירה disabled until both description and date are filled", "creates a manual tattoo, toasts, and appends it to the list"; count updates via summary invalidation `useSaveTattoo.ts:51` |
| AC5 | `validation_failed` → inline Hebrew field messages; `version_conflict` reseeds form; network → Hebrew toast | pass | test "maps a server validation_failed to an inline field message"; reseed `TattooFormModal.tsx:113-119` (`conflictCurrent`); network toast `useSaveTattoo.ts:59-61` |
| AC6 | Photo-less `העלאת תמונה` uploads+attaches; existing photo replace/remove; one-photo 409 → Hebrew toast | pass | tests "uploads and attaches a picked image…", "toasts a permission error when the picker is denied"; replace/remove `ClientTattoos.tsx:70-77`; 409 toast `useTattooPhoto.ts:80-82` |
| AC7 | `actualMinutes` shows as `N דק׳` when present, omitted when absent; editable only on manual; appointment-linked read-only | pass (inspection) | `TattooRow.tsx:42-51` (segment + `<Num>` only when `actualMinutes != null`); the only write path is the manual `TattooFormModal` — no edit UI for appointment-linked tattoos |
| AC8 | Manual tattoo deletable via confirm modal (secondary `ביטול` / destructive `מחיקה`); appointment-linked not deletable; list refreshes | pass | tests "offers delete on a manual tattoo but not on an appointment-linked one", "deletes a manual tattoo after confirm and drops it from the list"; `ClientTattoos.tsx:109-128`, `TattooRow.tsx:89-95` |
| AC9 | No prices; RTL logical start/end; numbers/dates/durations isolated-LTR; light+dark tokens; 44px touch; styles from `tokens.json` | pass (inspection) | greps across `features/tattoos/**`: no `₪`/`agorot`/`price`, no `left`/`right` style props, no hard-coded hex; numbers via `<Num>` (isolated-LTR); styles from `useTheme()` tokens (only documented metrics are the 76px/150px thumbnail sizes, per the `cardMetrics` pattern) |

## Checks Run

- build: n/a — Expo app, no `build` script (`apps/mobile/package.json`: start/ios/web/lint/typecheck/test/gen:theme)
- lint: `npx expo lint` — pass (0 errors; 2 pre-existing warnings in `appointments/AppointmentEditorModal.test.tsx`, unrelated)
- typecheck: `npx tsc --noEmit` — pass
- tests: `npx jest` — 369 passed, 1 failed (`__tests__/theme/gen-theme.test.ts`); the 13 new `client-tattoos` tests all pass

## Issues Found

| # | Severity | Issue | Route |
|---|---|---|---|
| 1 | med | `__tests__/theme/gen-theme.test.ts` failed locally — **not** content drift: the committed blob is LF and CI was green, but `core.autocrlf=true` with no `.gitattributes` checked the file out as CRLF on this Windows machine, failing the byte-for-byte compare. **Resolved** post-QA by pinning `src/theme/tokens.generated.ts` to `eol=lf` via `apps/mobile/.gitattributes` (commit `eef5396`); the full suite is now green. | resolved (chore) |

## Notes

- Verdict is **PASS WITH NOTES** under **setup** mode: all 9 ACs of this spec pass and the spec's own tests/typecheck/lint are green. The single failing test was an unrelated line-ending artifact (see Issue #1), resolved post-QA by the `.gitattributes` pin — the full suite is now green on this machine.
- AC7 and AC9 are verified by inspection (with `file:line`) rather than dedicated tests — they are display/stylistic invariants. AC7's `actualMinutes` rendering is also exercised incidentally (the `WITH_PHOTO` fixture carries `actualMinutes: 75`).
- Design-fidelity (T9): the iPhone `.card.tat` row and iPad `.tgrid` 3-column layout are implemented; the simulator-screenshot step of design-fidelity "Done means #3" was waived in setup mode (no iOS simulator on the Windows host) and recorded in the spec Changelog — on-device/iPad visual verification remains for a Mac.
- The date segment in the meta line is rendered as a plain string (not wrapped in `<Num>`), mirroring the cited `QuoteRow` template; it renders left-to-right correctly. Durations/counts use `<Num>` isolation.
- No PR yet — expected; the `pr` skill is the next step after the gen-theme drift is cleared.
