# Tasks — Book From Quote

> Epic: calendar-appointments
> Spec: 2026-12-03-book-from-quote
> Branch: feat/calendar-appointments/book-from-quote
> PR: https://github.com/DavidSalmon13/ink/pull/102

## Pre-fill core

- [x] T1 Save spec documentation (spec.md, tasks.md, standards.md, references.md) + update epic.md & specs.index.yml
- [x] T2 Add `prefillFromQuote(quote)` pure mapper (apps/mobile/src/features/appointments/prefillFromQuote.ts)
- [x] T3 Build `QuotePickerField.tsx` — optional saved-quote picker over useClientQuotes, selection + prefill hint (apps/mobile/src/features/appointments/QuotePickerField.tsx)

## Editor integration

- [x] T4 Wire the picker + prefill into `AppointmentEditorModal.tsx`: insert row in mockup order, editable prefill, set `quoteId` on the payload, support clearing the link
- [x] T5 Widen `AppointmentEditor.tsx` `openCreate` to accept an optional `{ quote, client }` prefill

## External entry point

- [x] T6 Add `quoteId` prop + prefill gate to `CalendarScreen.tsx` (useQuote + useClient → openCreate prefilled); read & clear the param in `app/(tabs)/calendar.tsx` (mirror calculator.tsx)
- [x] T7 Add a "קביעת תור" action to `QuoteRow.tsx` and wire it in `ClientQuotes.tsx` to navigate to /(tabs)/calendar with quoteId

## Verification

- [x] T8 Tests (testing skill, TDD first): prefillFromQuote unit; modal prefill + `quoteId` payload + editability; clear-link → null; two appointments share one quoteId (multi-session); external entry navigation + prefill
- [x] T9 Run QA against acceptance criteria (qa skill) — PASS WITH NOTES (qa-report.md)
