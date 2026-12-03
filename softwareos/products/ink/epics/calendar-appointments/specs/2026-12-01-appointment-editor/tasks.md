# Tasks — Appointment Editor

> Epic: calendar-appointments
> Spec: 2026-12-01-appointment-editor
> Branch: feat/calendar-appointments/appointment-editor
> PR: https://github.com/DavidSalmon13/ink/pull/101

## Tests first (TDD)

- [x] T1 Write failing unit tests for the Israel-time `startAt` composer in `apps/mobile/src/features/calendar/calendarDates.test.ts` — valid Y/M/D + H:M → correct UTC ISO instant, DST boundary cases, rejects invalid date/time components (AC5)
- [x] T2 Write failing unit tests for the ₪→agorot (×100, integer) and agorot→₪ round-trip parsing used by the editor (AC6)
- [x] T3 Write failing tests for `useSaveAppointment` in `apps/mobile/src/features/appointments/useSaveAppointment.test.ts` — create (fresh UUID, no `version`) and edit (spreads `version`) call `saveAppointment`; on success seeds detail via `setQueryData` and invalidates `['appointments']`; maps `version_conflict`/`validation_failed`/`NetworkError` to Hebrew outcomes (AC7)
- [x] T4 Write failing component tests for `AppointmentEditorModal` — renders required fields minus quote row; disabled save until client+valid date/time+description present; invalid date/time and >200-char description show inline Hebrew errors; cancel/close discards; absence of status/cancel/delete/notes/quote controls (AC2, AC4, AC5, AC6, AC8, AC9)

## Helpers

- [x] T5 Add pure `composeIsraelStartAt(y,m,d,h,min)` helper in `apps/mobile/src/features/calendar/calendarDates.ts` (mirror `startOfIsraelDayUtc`) returning an Asia/Jerusalem-correct ISO instant or a typed invalid result — make T1 pass (AC5)
- [x] T6 Add the ₪↔agorot parse/format helper the editor uses (reuse the calculator's convention; colocate with the calculator helper or a `features/appointments` sibling) — make T2 pass (AC6)

## Save hook

- [x] T7 Add `useSaveAppointment` in `apps/mobile/src/features/appointments/useSaveAppointment.ts` mirroring `useSaveQuote`/`useSaveClient` — `useMutation` over `saveAppointment(api,id,input)` (`PUT /appointments/{id}`); on success toast + `setQueryData` detail seed (fresh version) + `invalidateQueries(['appointments'])`; map `version_conflict`/`validation_failed`/`NetworkError` to Hebrew toasts — make T3 pass (AC7)

## Client picker

- [x] T8 Lift `ClientPicker` from `apps/mobile/src/features/quotes/ClientPicker.tsx` to its natural home `apps/mobile/src/features/clients/`, updating the quotes import site and any barrel, so the editor imports it without a feature cycle (AC4)

## Editor modal

- [x] T9 Build `AppointmentEditorModal` in `apps/mobile/src/features/appointments/AppointmentEditorModal.tsx` mirroring `ClientFormModal.tsx`: `Modal` + `Field`s, all-local `useState`, `const [id]=useState(()=>appt?.id ?? Crypto.randomUUID())`, `const [version]=useState(appt?.version)` spread only when defined, keyed fresh per open. Fields in mockup order minus quote row: client (`ClientPicker`, required), date + start time two-col (LTR `Field`s), duration (unit דק׳) + price (unit ₪) two-col, description (multiline). Title "תור חדש" vs edit. Footer ביטול (secondary) + שמירת תור (primary) (AC1, AC4, AC9)
- [x] T10 Wire the modal's submit: compose `startAt` via T5, serialize price via T6, assemble `AppointmentInput` (`quoteId: null`, no status/notes surfaced), `await save.mutateAsync({id,input})`; `loading={save.isPending}`, `disabled` until required valid; handle `version_conflict` (reload values+version, stay open) and `validation_failed` (map `details.fields` → inline Hebrew); offline toast — make T4 pass (AC5, AC6, AC7, AC8)
- [x] T11 Verify light+dark and RTL against `design/pages/CalendarNewAppointment.html` and `.ipad.html` per `standards/frontend/design-fidelity.md`, tokens only, no hardcoded colors (AC1)

## Calendar wiring

- [x] T12 Add an open-state slot (small provider mirroring `features/quotes/QuoteSave.tsx`'s `QuoteSaveProvider`, or local state) that hosts `AppointmentEditorModal` and exposes create/edit openers
- [x] T13 Wire "תור חדש" `Button` in `apps/mobile/src/features/calendar/CalendarScreen.tsx` (iPhone :408, iPad sidebar :845) to open the create modal, prefilling the selected day (AC2)
- [x] T14 Wire appointment-block `Pressable` onPress — `AppointmentBlock` (:146-171) and `WeekAppointmentBlock` (:476-500) — to open the editor prefilled from the tapped `Appointment` (edit mode) (AC3)

## Verification

- [x] T15 Run the testing skill — execute the full suite, confirm T1–T4 pass and the editor/hook/helper coverage maps to AC1–AC9
- [x] T16 Run the qa skill against the acceptance criteria (AC1–AC9), confirming the quote-row omission is recorded as a Changelog deviation from the mockup
