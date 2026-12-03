# Book From Quote

> Epic: ../../epic.md
> Status: in-progress
> Branch: feat/calendar-appointments/book-from-quote
> Covers: apps/mobile/src/features/appointments/prefillFromQuote.ts, apps/mobile/src/features/appointments/QuotePickerField.tsx, and additive touches to apps/mobile/src/features/appointments/AppointmentEditorModal.tsx + AppointmentEditor.tsx (appointment-editor), apps/mobile/src/features/calendar/CalendarScreen.tsx + apps/mobile/app/(tabs)/calendar.tsx (calendar-view), apps/mobile/src/features/quotes/QuoteRow.tsx + ClientQuotes.tsx (client-quotes)

## Overview

The quote→booking half of the calendar-appointments epic. appointment-editor shipped the create/edit modal
but deliberately omitted the mockup's saved-quote row and the "קביעת תור" entry point, delegating both here
(its AC9). This spec adds (1) an optional "הצעת מחיר שמורה" picker inside the editor that pre-fills the
appointment from one of the client's saved quotes, and (2) a "קביעת תור" action on each saved-quote row in the
client card that opens the editor pre-filled from that quote. Pre-filled fields (description = quote title,
duration = quote estimated minutes, price = quote final price) stay fully editable; the appointment carries the
quote's id (`AppointmentInput.quoteId`, which the editor hardcodes to null today) and the original quote is
never modified. One quote can be booked as several appointments. The epic tech plan fixes the data shape, so
this is implementation.

## Goals & User Stories

- As Aya, when booking an appointment I can pick one of the client's saved quotes, and the description, price
  and duration fill in from it — still editable — so I don't re-type what I already priced.
- As Aya, from a saved quote on the client card I can tap "קביעת תור" and land in the appointment editor
  already filled from that quote, with the right client preselected.
- As Aya, I can book one large piece as several appointments from the same quote (sessions).
- As Aya, booking from a quote never changes the quote itself.

## Acceptance Criteria

1. AC1: The editor renders the optional "הצעת מחיר שמורה (אופציונלי)" field between the client picker and the
   date row, matching `CalendarNewAppointment.html` (iPhone) and `CalendarNewAppointment.ipad.html` (iPad) —
   layout, hierarchy, spacing, typography, exact Hebrew, tokens only, light/dark, logical RTL.
2. AC2: The picker is enabled once a client is chosen and lists that client's saved quotes newest-first
   (reusing `useClientQuotes`); with no client it is inert/disabled. Loading / error / empty states reuse the
   shared `src/ui` states.
3. AC3: Selecting a quote links it and pre-fills: description ← `quote.title`, duration ←
   `quote.estimatedMinutesTotal`, agreed price ← `quote.finalPriceAgorot` (shown in ₪). While a quote is
   linked, the "מולא אוטומטית מההצעה — אפשר לערוך" hint shows under the field.
4. AC4: Every pre-filled field stays fully editable; editing a field does not drop the linked quote, and
   **save writes the entered values**, not the quote's. The payload sends `quoteId` = the linked quote's id;
   a manual appointment with no quote still sends `quoteId: null`. The quote itself is never written.
5. AC5: The linked quote can be cleared back to none (`quoteId` → null) without wiping the already-entered
   fields. Editing an existing appointment that already has a `quoteId` shows that quote as linked.
6. AC6: Each saved-quote row on the client card exposes a "קביעת תור" action that opens the appointment editor
   in create mode, pre-filled from that quote (AC3) with the quote's client preselected. The existing row
   behaviour (tap row → reopen in Calculator; trash → delete) is unchanged.
7. AC7: One quote can be booked as several appointments — booking from the same quote again opens a fresh
   editor and creates a new appointment; appointments already linked to that quote are untouched.
8. AC8: Deviations from the mockup are recorded in the Changelog — the client-card quote list and its
   "קביעת תור" action have no mockup and are built from `src/ui` + tokens; the design-fidelity simulator
   screenshot check is waived in setup mode (no iOS simulator on the Windows host), to be eyeballed on device
   before `/go-production`.

## Technical Approach

- **New `apps/mobile/src/features/appointments/prefillFromQuote.ts`** (this spec owns): pure
  `prefillFromQuote(quote: Quote)` → `{ quoteId: quote.id, description: quote.title,
  duration: String(quote.estimatedMinutesTotal), price: agorotToShekels(quote.finalPriceAgorot) }`. Reuses
  `price.ts`. Unit-tested.
- **New `apps/mobile/src/features/appointments/QuotePickerField.tsx`** (this spec owns): the optional
  "הצעת מחיר שמורה" field — shows the linked quote summary (`title · N דק׳`) or a placeholder, opens a picker
  listing `useClientQuotes(clientId)` (requires a client; reuses shared Loading / Error / Empty),
  `value: Quote | null` / `onChange`. Renders the `.prefill` hint while linked. `src/ui` + tokens only.
- **Additive touch — `AppointmentEditorModal.tsx`** (appointment-editor-owned): accept optional prefill
  (`quote?: Quote | null`, resolved `prefillClient?: Client | null`); hold selected-quote state; insert
  `QuotePickerField` after `ClientPicker`; on quote select apply `prefillFromQuote` to the editable fields;
  replace the hardcoded `quoteId: null` with the linked quote's id (or null). Keep the all-local-state /
  one-UUID-per-open / version contract.
- **Additive touch — `AppointmentEditor.tsx`** (appointment-editor-owned): widen `openCreate` to accept an
  optional `{ quote, client }` prefill and thread it to the modal.
- **Additive touch — `CalendarScreen.tsx` + `app/(tabs)/calendar.tsx`** (calendar-view-owned): mirror the
  calculator — `calendar.tsx` reads `quoteId` via `useLocalSearchParams`, clears it on `blur`, passes to
  `CalendarScreen({ quoteId })`; a small gate fetches `useQuote(quoteId)` + `useClient(quote.clientId)` and
  calls `openCreate(today, { quote, client })` once loaded.
- **Additive touch — `QuoteRow.tsx` + `ClientQuotes.tsx`** (client-quotes-owned): add an `onBook?(quote)`
  control ("קביעת תור", a secondary/ghost `Button` — no new icon) to the row; `ClientQuotes` wires it to
  `router.push({ pathname: '/(tabs)/calendar', params: { quoteId: quote.id } })`, mirroring `reopen`.
- **Multi-session / untouched quote:** no `quoteId` uniqueness; each open mints a fresh appointment id, so one
  quote → many appointments and the quote is never written. No new dependency; no tattoo/income side effects.

## Out of Scope

- Cancel (status→cancelled) and postpone (`cancel-postpone`).
- Tattoo auto-creation and month-income aggregation (completed-tattoos / My Data epics).
- A native date/time picker; any change to the quote (read-only here).
- Opening the editor in-place over the client card (we navigate to the calendar tab, mirroring the
  calculator) — no second `AppointmentEditorProvider`.

## Standards Applied

- [frontend/design-fidelity](../../../../../../standards/frontend/design-fidelity.md) — copy the picker row
  from `CalendarNewAppointment.html` + `.ipad.html`; tokens only; logical RTL; numbers/times in isolated LTR
  runs; exact Hebrew; light/dark; the no-mockup quote-list action recorded as a deviation.
- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch per spec, conventional
  commits scoped to the epic, PR via the pr skill.

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-12-03 | David Schwartzman | created | Initial shaping (Both, TDD). Description pre-fill = quote.title; separate spec with recorded additive touches into appointment-editor / calendar-view / client-quotes; navigate-to-calendar entry point mirrors the calculator | — |
