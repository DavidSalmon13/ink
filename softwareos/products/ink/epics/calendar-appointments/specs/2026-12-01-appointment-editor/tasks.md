# Tasks — Appointment Editor

> Epic: calendar-appointments
> Spec: 2026-12-01-appointment-editor
> Branch: feat/calendar-appointments/appointment-editor

## Editor

- [ ] T1 Save spec documentation (spec.md, tasks.md, standards.md, references.md) + update epic.md Specs table and specs.index.yml
- [ ] T2 appointmentTime.ts — date/time ⇄ ISO startAt in Asia/Jerusalem + shekels⇄agorot helpers (TDD: tests first)
- [ ] T3 useSaveAppointment.ts — useMutation over saveAppointment; invalidate ['appointments'] + clientSummaryKey; conflict/offline/failed toasts
- [ ] T4 AppointmentFormModal.tsx — Modal + Field + ClientPicker; create/edit branch (id/version); inline validation + version_conflict reload
- [ ] T5 Wire CalendarScreen.tsx entry points — DayView + WeekView create buttons (null) and appointment taps (edit); lift keyed modal state
- [ ] T6 Design-fidelity pass vs CalendarNewAppointment.html/.ipad.html on iPhone and iPad

## Verification

- [ ] T7 Write/confirm unit tests (testing skill) — appointmentTime round-trip (offset/DST/midnight), money parse, save+invalidate flow
- [ ] T8 Run QA against acceptance criteria (qa skill)
