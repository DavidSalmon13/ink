# References for Book From Quote

## Design

- `design/pages/CalendarNewAppointment.html` (iPhone 393×852) — the appointment modal. The saved-quote row
  sits **between** לקוח and תאריך: field label "הצעת מחיר שמורה (אופציונלי)", a bordered-primary input showing
  the linked quote summary (`title · N דק׳`), and below it the `.prefill` hint
  "מולא אוטומטית מההצעה — אפשר לערוך". When linked, description/duration/price show the quote's values.
- `design/pages/CalendarNewAppointment.ipad.html` (iPad 1180×820) — same fields, wider modal.
- **No mockup** exists for the client card's saved-quote list (client-quotes built it from `src/ui` + tokens),
  so the "קביעת תור" action on each row is likewise built from `src/ui` + tokens (recorded deviation, AC8).

## Related Specs

<!-- Populated by /shape-spec Step 4 (Pre-Flight Integrity Check). -->

- **[Related]** [../2026-12-01-appointment-editor/spec.md](../2026-12-01-appointment-editor/spec.md) — owns
  `apps/mobile/src/features/appointments/**`. Its AC9 explicitly deferred the saved-quote picker + prefill and
  the "קביעת תור" entry point to this spec. This spec adds two new sibling files there
  (`prefillFromQuote.ts`, `QuotePickerField.tsx`) and makes additive touches to `AppointmentEditorModal.tsx`
  (insert the row, prefill, set `quoteId`) and `AppointmentEditor.tsx` (prefill opener). Kept separate: a
  distinct capability with its own branch/PR.
- **[Related]** [../2026-11-30-calendar-view/spec.md](../2026-11-30-calendar-view/spec.md) — owns
  `apps/mobile/src/features/calendar/**` and `app/(tabs)/calendar.tsx`. This spec adds an additive `quoteId`
  route-param seam (a prefill gate in `CalendarScreen.tsx` + param read/clear in `calendar.tsx`), mirroring the
  calculator's reopen. Kept separate: calendar-view is read-only; this is the quote entry point.
- **[Related]** [calculator-quotes / client-quotes](../../../calculator-quotes/specs/2026-11-26-client-quotes/spec.md) —
  owns `apps/mobile/src/features/quotes/ClientQuotes.tsx` + `QuoteRow.tsx`. This spec adds a "קביעת תור" action
  (an `onBook` control) to the row and wires the navigation in the list. Kept separate: additive entry point,
  no change to quote save/list behaviour.
- **[Related]** [calculator-quotes / save-quote](../../../calculator-quotes/specs/2026-11-25-save-quote/spec.md) —
  owns `apps/mobile/src/features/quotes/**` (hooks). This spec only *reads* via `useClientQuotes` / `useQuote`;
  no change to the save path.

## Upstream Meeting

- None.

## Similar Implementations

### Quote → screen reopen via route param (the pattern to mirror)

- **Location:** `apps/mobile/app/(tabs)/calculator.tsx` (reads `quoteId` via `useLocalSearchParams`, clears it
  on `blur`, passes to `CalculatorScreen`) + `CalculatorScreen`'s `EditQuoteGate` (fetches `useQuote(quoteId)`
  and seeds state).
- **Relevance:** the exact mechanism for the "קביעת תור" external entry point — `calendar.tsx` reads
  `quoteId`, `CalendarScreen` fetches the quote (+ its client) and opens the editor pre-filled.

### Navigate-with-quoteId action

- **Location:** `apps/mobile/src/features/quotes/ClientQuotes.tsx` `reopen` →
  `router.push({ pathname: '/(tabs)/calculator', params: { quoteId } })`.
- **Relevance:** the "קביעת תור" action mirrors it to `/(tabs)/calendar`.

### Appointment editor modal + provider

- **Location:** `apps/mobile/src/features/appointments/AppointmentEditorModal.tsx` (all-local `useState`, one
  UUID per open, `quoteId: null` hardcoded today) and `AppointmentEditor.tsx` (`openCreate`/`openEdit`;
  `AppointmentEditorProvider` mounted only inside `CalendarScreen`).
- **Relevance:** where the picker row and the prefill opener are wired in.

### Hooks & helpers to reuse

- **Location:** `useClientQuotes(clientId)` + `useQuote(id)` (`features/quotes/useClientQuotes.ts`);
  `useClient(id)` + `getClient` (`features/clients/card/useClientCard.ts`); `agorotToShekels`
  (`features/appointments/price.ts`).
- **Relevance:** quote list for the picker, quote + client fetch for the gate, ₪ conversion for the price
  prefill. Quote shape: `quote.title`, `quote.estimatedMinutesTotal`, `quote.finalPriceAgorot`,
  `quote.clientId`.
