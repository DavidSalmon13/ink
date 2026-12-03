# QA Report — Book From Quote

> Spec: spec.md
> Date: 2026-12-03 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | Editor renders the optional "הצעת מחיר שמורה (אופציונלי)" field between the client picker and the date row, per the mockup | pass | `QuotePickerField` rendered at `AppointmentEditorModal.tsx:262`, between `ClientPicker` (`:260`) and the date/time row (`:268`); exact label at `QuotePickerField.tsx:13`; tokens-only (`QuotePickerField.tsx:55-105`); test `AppointmentEditorModal.test.tsx:115` ("renders the saved-quote row"). Pixel-level fidelity (side-by-side simulator screenshot) waived per AC8 — see Notes. |
| AC2 | Picker enabled once a client is chosen, lists that client's quotes newest-first via `useClientQuotes`; inert with no client; shared loading/error/empty states | pass | Disabled + 0.5 opacity with no client `QuotePickerField.tsx:65-66,80`; lists `useClientQuotes` with shared `LoadingState`/`ErrorState`/`EmptyState` `QuotePickerField.tsx:135-146`; newest-first delegated to `useClientQuotes` ordering; tests `QuotePickerField.test.tsx:44` (inert), `:52` (lists), `:76` (empty) |
| AC3 | Selecting a quote links it and pre-fills description/duration/price; "מולא אוטומטית מההצעה — אפשר לערוך" hint shows while linked | pass | `onPickQuote` applies `prefillFromQuote` `AppointmentEditorModal.tsx:153-155`; mapper `prefillFromQuote.ts:23-30`; hint `QuotePickerField.tsx:98-105`; tests `prefillFromQuote.test.ts` (all fields), `AppointmentEditorModal.test.tsx:206`, `QuotePickerField.test.tsx:85` (hint) |
| AC4 | Pre-filled fields stay editable; save writes the entered values; payload `quoteId` = linked id, else null; quote never written | pass | Editable via `set()` `AppointmentEditorModal.tsx:139-142`; `quoteId` on payload `:205,214`; manual appointment sends `quoteId: null`; only the appointment is saved (quote untouched); tests `AppointmentEditorModal.test.tsx:142` (manual→null), `:217` (edited price + linked `quoteId`) |
| AC5 | Linked quote can be cleared to null without wiping entered fields; editing an existing appointment with a `quoteId` shows that quote linked | pass | Clear keeps values `AppointmentEditorModal.tsx:146-156` (test `:268`); edit-mode re-link via `LinkedQuoteLoader` + initial `quoteId` from `appt.quoteId` `:97-103,:134,:264-266` (verified by inspection — no dedicated test, see Notes) |
| AC6 | Each saved-quote row exposes "קביעת תור" opening the editor pre-filled with the quote's client preselected; existing row behaviour unchanged | pass | Action `QuoteRow.tsx:44`; `ClientQuotes.book` → `router.push({ pathname: '/(tabs)/calendar', params: { quoteId } })` `ClientQuotes.tsx:34-35`; `calendar.tsx:14-24` reads/clears param; `BookFromQuoteGate`/`QuoteBookingOpener` open prefilled `CalendarScreen.tsx:984-1002`; row press (reopen) + trash intact `QuoteRow.tsx:28,45-49`; tests `QuoteRow.test.tsx`, `ClientQuotes.test.tsx`, `AppointmentEditorModal.test.tsx:241` |
| AC7 | One quote can be booked as several appointments; each booking is a fresh appointment, existing ones untouched | pass | Fresh `Crypto.randomUUID()` per open `AppointmentEditorModal.tsx:126`; no `quoteId` uniqueness; test `AppointmentEditorModal.test.tsx` multi-session (two opens → both `quoteId: 'quote-77'`, distinct appointment ids, quote object unchanged) |
| AC8 | Mockup deviations recorded in the Changelog; design-fidelity simulator screenshot check waived in setup | pass with note | No-mockup deviation (client-card quote list + "קביעת תור") and the simulator waiver are documented in AC8 (`spec.md:50-53`) and `references.md:10-11`; however the Changelog table (`spec.md:100-102`) has no dedicated deviation row — recommend adding one (see Notes) |

## Checks Run

- build: no dedicated build script (Expo app — `start`/`ios`/`web` only) — n/a
- lint: `expo lint` — pass (0 errors; 2 pre-existing `no-require-imports` warnings in the untouched `@/features/clients` mock block)
- typecheck: `tsc --noEmit` — pass
- tests: `jest` — fail (350 passed, 1 failed) — the single failure is `__tests__/theme/gen-theme.test.ts`, a pre-existing CRLF/LF line-ending diff of `src/theme/tokens.generated.ts` unrelated to this spec (see Issues). The spec's own suites are fully green: `prefillFromQuote.test.ts`, `QuotePickerField.test.tsx`, `AppointmentEditorModal.test.tsx` (13), `QuoteRow.test.tsx`, `ClientQuotes.test.tsx`.

## Issues Found

| # | Severity | Issue | Route |
|---|---|---|---|
| 1 | low | `__tests__/theme/gen-theme.test.ts` fails on a CRLF/LF line-ending diff of the generated tokens file — pre-existing, unrelated to book-from-quote (Windows checkout + Git autocrlf artifact) | Separate fix (e.g. `.gitattributes` `eol=lf` on the generated file + regenerate); must be green before `/go-production` |
| 2 | low | AC8 Changelog lacks a dedicated row for the recorded mockup deviation + simulator waiver (they are documented in AC8 and references.md, but not in the Changelog table design-fidelity points to) | Add a Changelog row to `spec.md` |

## Notes

- **AC1 visual fidelity is deferred, not skipped.** The simulator screenshot comparison in `frontend/design-fidelity` ("Done means" #3) is explicitly waived in setup mode per AC8 (no iOS simulator on the Windows host). Structure, placement, exact Hebrew, and tokens-only usage are verified by inspection + tests; the pixel-level match against `CalendarNewAppointment.html` / `.ipad.html` must be eyeballed on device before `/go-production`.
- **AC5 edit-mode re-link** (an existing appointment that already carries a `quoteId` showing its quote as linked) is verified by code inspection (`LinkedQuoteLoader`, `AppointmentEditorModal.tsx:97-103,264-266`) rather than a dedicated test. Worth a follow-up test, but the path is present and correct.
- **Branch state:** no PR open for `feat/calendar-appointments/book-from-quote` and not merged into `origin/main`. Open one via the `pr` skill — this report plus the green spec suites are the evidence it will cite.
- **Spec `> Status:`** is `in-progress`, consistent with reality (work complete, not yet PR'd/merged).
- All non-cancelled tasks T1–T8 are `[x]`; T9 is this QA run.
