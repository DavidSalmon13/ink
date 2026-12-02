# Appointment Editor

> Epic: ../../epic.md
> Status: shaped
> Branch: feat/calendar-appointments/appointment-editor
> Covers: apps/mobile/src/features/calendar/editor/**, the תור חדש create buttons and appointment-tap handlers in apps/mobile/src/features/calendar/CalendarScreen.tsx

## Overview

The center-screen new/edit appointment modal — the write-half of the calendar-appointments epic. It
wires the create buttons and appointment taps that `calendar-view` shipped inert (its AC7), reusing the
existing `api/appointments.ts` layer and the Modal/Field/Button/ClientPicker primitives. Create and edit
share one modal (`CalendarNewAppointment.html` / `.ipad.html`); there is no separate edit mockup, so edit
reuses the "new" layout with an `עריכת תור` title — a recorded deviation. The saved-quote picker + its
auto-fill + the `קביעת תור` entry point are deferred to `book-from-quote`; cancel/postpone/delete to
`cancel-postpone`. The epic has a tech plan; no data modelling is open.

## Goals & User Stories

- As Aya, I tap "תור חדש" and get a modal where I pick a client, set date/time/duration/price and a
  description, and save — the appointment then shows on the calendar without a manual refresh.
- As Aya, I tap an existing appointment and edit its fields in the same modal, and my changes show on the
  calendar.
- As Aya, I can add a brand-new client from inside the picker without leaving the modal.

## Acceptance Criteria

1. On iPhone the "תור חדש" button (Calendar.html top button) and on iPad the sidebar block button open a
   center-screen modal matching `CalendarNewAppointment.html` / `CalendarNewAppointment.ipad.html`
   (max-width ~353 / ~460), RTL, styled only from tokens.
2. The modal shows, in mockup order: client picker (לקוח), date (תאריך), start time (שעת התחלה),
   duration (משך · דק׳), agreed price (מחיר מוסכם · ₪), description (תיאור קעקוע). The saved-quote field
   is out of scope (book-from-quote) and absent in this spec.
3. Client is required; Save (שמירת תור) is disabled until a client is chosen. Choosing "לקוח חדש" in the
   picker creates a client inline and selects them.
4. Date and start time are entered as the mockup's LTR text inputs (DD.MM.YYYY, HH:MM); duration as whole
   minutes; price typed in shekels and stored as integer agorot (no floats), shown with a thousands
   separator via formatMoney/Num.
5. Saving a new appointment generates a client-side UUID and PUTs with no version (status defaults
   scheduled); it then appears on the calendar day/week it falls in, with no manual refresh (the
   `['appointments']` query and the client summary are invalidated).
6. Tapping an existing appointment opens the same modal pre-filled and titled עריכת תור; Save PUTs with the
   existing id + version and the calendar reflects the change.
7. startAt is composed from the entered date + time in Asia/Jerusalem and sent as an ISO instant; opening
   that appointment for edit shows the same local date and time back (round-trips across the Israel offset,
   including DST and midnight boundaries).
8. API `validation_failed` maps to inline Hebrew messages on the offending fields; a `version_conflict` on
   edit reloads the modal from `details.current` with the new version and tells the user to review.
9. "ביטול", the header X, and tapping the scrim dismiss the modal without saving.
10. Price and all numeric/date/time values render as isolated LTR tabular runs inside the RTL modal
    (Num / Field `ltr`), never reversing digit groups.

## Technical Approach

New files under `apps/mobile/src/features/calendar/editor/`:
- `appointmentTime.ts` — pure helpers composing `{ dateStr, timeStr }` → ISO `startAt` via
  `startOfIsraelDayUtc` + `israelClock` (calendarDates.ts), and the inverse for edit pre-fill; plus
  shekels↔agorot parse/format. **TDD target** (Israel offset, DST, midnight, money rounding).
- `useSaveAppointment.ts` — clone `useSaveClient`: `useMutation` over `saveAppointment`; `onSuccess` awaits
  invalidation of `appointmentsKey` and `clientSummaryKey(clientId)`; `onError` conflict/offline/failed
  toasts; expose a `conflictCurrent`-style reload helper.
- `AppointmentFormModal.tsx` — clone `ClientFormModal`: props `{ appointment: Appointment | null; onClose;
  onSaved? }`. `const [id] = useState(() => appointment?.id ?? Crypto.randomUUID())`,
  `version = appointment?.version`. Plain `useState` form state with a curried `set()` that clears field
  errors. Fields via `Field` + `ClientPicker`; footer = array of two `block` Buttons (ביטול / שמירת תור).
  Title תור חדש (create) / עריכת תור (edit). Save builds `AppointmentInput`, `await mutateAsync`, then
  `onSaved?.(saved); onClose()`.

Wiring in `CalendarScreen.tsx` (calendar-view's file — planned handoff per its AC7): lift modal state into
`CalendarScreen`; open with `null` from the DayView button (~L408) and WeekView sidebar button (~L845);
open with the tapped appointment from `AppointmentBlock` (~L147) and `WeekAppointmentBlock` (~L476). Mount
`{editing !== undefined ? <AppointmentFormModal .../> : null}` keyed per open so each open is fresh.

No new dependency: date/time use `Field` text inputs (matches the mockup, keeps react-native-web support).
Status toggle and notes field are omitted (not in the mockup). No tattoo write (completed-tattoos epic).

## Out of Scope

- Saved-quote picker, auto-fill, and the `קביעת תור` entry point → `book-from-quote`.
- Cancel / postpone / delete (destructive) action and its income/tattoo propagation → `cancel-postpone`.
- `notes` field and a scheduled/cancelled status toggle (neither is in the mockup).
- Native date/time picker wheels (the mockup uses plain text inputs).
- The client-card "appointments" tab/list; tattoo auto-creation (completed-tattoos epic); month-income
  aggregation (My Data).

## Standards Applied

- [frontend/design-fidelity](../../../../../../standards/frontend/design-fidelity.md) — the modal copies
  CalendarNewAppointment.html / .ipad.html on iPhone and iPad; styles only from tokens; start/end not L/R.
- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch
  feat/calendar-appointments/appointment-editor off main; conventional commits scoped to the epic.

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-12-01 | David Schwartzman | created | Initial shaping (Both; quote-picker + cancel deferred to siblings; create+edit; TDD) | — |
