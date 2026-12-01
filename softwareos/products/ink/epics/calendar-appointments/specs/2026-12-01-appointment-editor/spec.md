# Appointment Editor

> Epic: ../../epic.md
> Status: in-progress
> Branch: feat/calendar-appointments/appointment-editor
> Covers: apps/mobile/src/features/appointments/**, and additive touches to apps/mobile/src/features/calendar/calendarDates.ts (Israel-time startAt composer) + apps/mobile/src/features/calendar/CalendarScreen.tsx (wiring the inert "תור חדש" + appointment press)

## Overview

The create/edit half of the calendar-appointments epic. calendar-view shipped the read-only יומן tab with a
"תור חדש" button and tappable appointment blocks left deliberately inert (its AC7 delegated the wiring here).
This spec builds the center-screen appointment modal from `design/pages/CalendarNewAppointment.html`
(iPhone) and `CalendarNewAppointment.ipad.html` (iPad): pick a client, enter date + start time, duration,
agreed price and a tattoo description, and save through the appointment API's upsert (`saveAppointment` →
`PUT /appointments/{id}`). Create mints a fresh device UUID with no `version`; editing an existing appointment
sends its last-seen `version` for optimistic concurrency. One modal serves both the iPhone day view and the
iPad week view, following the repo's existing responsive split.

Manual entry only: the mockup's optional saved-quote picker (prefill from a quote) and the "קביעת תור" entry
point are deferred to `book-from-quote`; status/cancel and postpone are `cancel-postpone`. The epic's tech
plan already fixes the data shape, so this is implementation, not data modelling.

## Goals & User Stories

- As Aya, I can tap "תור חדש" on the calendar and book a new appointment — client, date, time, duration,
  price and description — without leaving the יומן tab.
- As Aya, I can tap an existing appointment and edit its details, and my change shows on the calendar
  immediately.
- As Aya, I'm stopped from saving an impossible date or time, or an empty client/description, with a clear
  Hebrew message.
- As Aya, if the same appointment changed elsewhere, I'm told and shown the current version rather than
  silently overwriting it.

## Acceptance Criteria

1. AC1: The editor renders as a centered modal matching `CalendarNewAppointment.html` (iPhone) and
   `CalendarNewAppointment.ipad.html` (iPad) — layout, hierarchy, spacing, typography, exact Hebrew, tokens
   only, light and dark, logical RTL — **minus** the saved-quote row (deferred; recorded in the Changelog).
   Title reads "תור חדש" when creating and an edit title when editing; footer is ביטול + שמירת תור.
2. AC2: The calendar's "תור חדש" button (iPhone day header and iPad sidebar) opens the editor in create
   mode, defaulting the date to the calendar's selected day; fields are otherwise empty.
3. AC3: Tapping an appointment block (day timeline and iPad week grid) opens the editor in edit mode,
   prefilled from that appointment (client, date, time, duration, price, description) with its `version`.
4. AC4: The client field reuses the existing client picker (search + "לקוח חדש"); a client is required and
   the appointment serializes the chosen `clientId`.
5. AC5: Date and start time are LTR text fields per the mockup; on save they compose a correct Asia/Jerusalem
   `startAt` instant (DST-correct). An invalid or unparseable date/time is blocked with an inline error and
   never produces a bad instant.
6. AC6: Duration (minutes, > 0) and agreed price (₪, serialized to integer `agreedPriceAgorot`, ≥ 0) are
   validated; the tattoo description is required and ≤ 200 characters. Invalid fields show inline Hebrew
   errors and block save.
7. AC7: Save goes through the upsert — create sends a fresh UUID and no `version`; edit sends the last-seen
   `version`. On success a toast shows and the calendar refreshes (the save invalidates `['appointments']`
   so every cached week range refetches). A `version_conflict` reloads the form with the current record and
   stays open; `validation_failed` maps to inline field errors; offline shows the standard offline toast.
8. AC8: ביטול / close dismisses the modal and discards edits without calling the API. The save button is
   disabled until the required fields are valid and shows a loading state while saving.
9. AC9: The editor surfaces no status/cancel, delete, notes, or saved-quote controls — those belong to
   `cancel-postpone` and `book-from-quote`. Every such deviation from the mockup is recorded in the Changelog.

## Technical Approach

- **New feature module `apps/mobile/src/features/appointments/`** (this spec owns it — clean ownership,
  matching the `src/api/appointments.ts` domain and the `features/<domain>/` convention):
  - `AppointmentEditorModal.tsx` — the modal, mirroring `ClientFormModal.tsx`: `Modal` + `Field`s, all-local
    `useState`, `const [id] = useState(() => appt?.id ?? Crypto.randomUUID())`, `version` from the edited
    appt, spread `version` only when defined, `await save.mutateAsync({ id, input })` then close; keyed fresh
    per open. Client field reuses `ClientPicker`. Save disabled until valid, `loading={save.isPending}`.
  - `useSaveAppointment.ts` — `useMutation` over `saveAppointment(api, id, input)`, mirroring
    `useSaveClient`/`useSaveQuote`: on success toast + seed the detail cache with the saved record (fresh
    `version`) + invalidate `['appointments']`; on error map `version_conflict` / `NetworkError` /
    `validation_failed` to Hebrew toasts (validation left to the form).
  - A small open-state slot (provider mirroring `features/quotes/QuoteSave.tsx`, or local state in
    `CalendarScreen`) hosting the modal and exposing openCreate(day?) / openEdit(appt).
- **Additive touch to `apps/mobile/src/features/calendar/calendarDates.ts`** (calendar-view-owned): add a
  pure `composeIsraelStartAt(y,m,d,h,min)` (mirroring `startOfIsraelDayUtc`) that validates the parsed
  `dd.mm.yyyy` + `HH:MM` fields and composes a DST-correct Asia/Jerusalem `startAt` ISO instant (or a typed
  invalid result), plus the inverse for edit prefill. ₪↔agorot reuses the calculator's convention.
- **Client picker reuse** — `ClientPicker` currently lives at `features/quotes/ClientPicker.tsx`; lift it to
  its natural home `features/clients/` (it already opens `ClientFormModal`) and update the one quotes import,
  so the editor imports it without a feature cycle. (Small touch outside this spec's covers — recorded.)
- **Wiring `CalendarScreen.tsx`** (calendar-view-owned; additive): give the two "תור חדש" buttons
  (`:408`, `:845`) an onPress → openCreate(selectedDay); give `AppointmentBlock` (`:146`) and
  `WeekAppointmentBlock` (`:476`) an onPress → openEdit(appointment).
- **No new dependency**, no writes beyond the appointment upsert, no tattoo/income side effects (later epics),
  no money shown on other screens.

## Out of Scope

- The saved-quote picker + prefill and the "קביעת תור" entry point (`book-from-quote`).
- Cancel (status→cancelled) and postpone (`cancel-postpone`).
- Deleting an appointment; surfacing notes/status in the form.
- Tattoo auto-creation and month-income aggregation (completed-tattoos / My Data epics).
- A native date/time picker (text fields per the mockup).

## Standards Applied

- [frontend/design-fidelity](../../../../../../standards/frontend/design-fidelity.md) — copy
  `CalendarNewAppointment.html` + `.ipad.html` exactly (minus deferred rows); tokens only; logical RTL;
  numbers/times in isolated LTR runs; exact Hebrew; light/dark; recorded deviations.
- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch per spec, conventional
  commits scoped to the epic, PR via the pr skill.

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-12-01 | David Schwartzman | created | Initial shaping (Both, TDD). Manual entry only; saved-quote picker + prefill deferred to book-from-quote; status/cancel/delete/notes deferred; date/time as text fields per the mockup | — |
| 2026-12-01 | David Schwartzman | deviation | T11 design-fidelity: static audit passed (tokens-only, logical RTL, exact Hebrew, light/dark, iPad width). The standard's simulator screenshot comparison was waived in setup mode — no iOS simulator on the Windows dev host; to be eyeballed on device before `/go-production` | T11 |
