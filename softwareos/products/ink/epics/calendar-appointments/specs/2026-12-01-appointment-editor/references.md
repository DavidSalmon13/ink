# References for Appointment Editor

## Design

- `design/pages/CalendarNewAppointment.html` (iPhone 393×852) — the new/edit appointment modal.
- `design/pages/CalendarNewAppointment.ipad.html` (iPad 1180×820) — same fields, wider modal (460px).
- Modal chrome: centered `.modal` card over a scrim; header title + close (סגירה) X; footer ביטול +
  שמירת תור. Fields in order: לקוח (client picker), [הצעת מחיר שמורה — OMITTED, see book-from-quote],
  תאריך + שעת התחלה (two-col), משך (דק׳) + מחיר מוסכם (₪) (two-col), תיאור קעקוע (multiline).

## Related Specs

<!-- Populated by /shape-spec Step 4 (Pre-Flight Integrity Check). -->

- **[Related]** [../2026-11-30-calendar-view/spec.md](../2026-11-30-calendar-view/spec.md) — owns
  `apps/mobile/src/features/calendar/**`. This spec adds files under a new `features/appointments/` dir and
  makes additive edits to calendar-view's `CalendarScreen.tsx` (wiring the inert "תור חדש" + appointment
  press, which calendar-view's AC7 explicitly delegated here) and `calendarDates.ts` (the `startAt`
  composer). Kept separate because it's a distinct create/edit capability with its own branch/PR.
- **[Related]** book-from-quote (not yet shaped) — will add the omitted saved-quote picker row + prefill and
  the "קביעת תור" entry point into this editor.
- **[Related]** cancel-postpone (not yet shaped) — will add status→cancelled and postpone (edit `startAt`),
  neither of which this editor surfaces.

## Similar Implementations

### Client form modal — the closest mirror

- **Location:** `apps/mobile/src/features/clients/ClientFormModal.tsx` + `useSaveClient`
  (`apps/mobile/src/features/clients/useClients.ts`).
- **Relevance:** a `Modal`-based create/edit form over the same upsert/versioned-write API shape.
- **Key patterns:** all-local `useState`; `const [id] = useState(() => client?.id ?? Crypto.randomUUID())`;
  `const [version] = useState(client?.version)` spread only when defined; `await save.mutateAsync({id,input})`;
  `version_conflict` reloads values+version and stays open; `validation_failed` maps `details.fields` to
  inline Hebrew; `loading={save.isPending}`, `disabled` until required valid; keyed fresh per open.

### Quote save sheet — second mirror

- **Location:** `apps/mobile/src/features/quotes/SaveQuoteSheet.tsx` + `useSaveQuote.ts`.
- **Key patterns:** same id/version pattern; `onSuccess` success toast + `setQueryData(detailKey, saved)` to
  seed the fresh version + `invalidateQueries(listKey)`. `useSaveAppointment` mirrors this against
  `saveAppointment` and invalidates `['appointments']`.

### Client picker — reused client field

- **Location:** `apps/mobile/src/features/quotes/ClientPicker.tsx` (to be lifted to `features/clients/`).
- **Relevance:** `value: Client | null` / `onChange`, debounced `useClients(q)` search, "לקוח חדש" opens
  `ClientFormModal` and auto-picks the new client. Directly reusable as the editor's client field.

### Appointment API + Israel-time helpers

- **Location:** `apps/mobile/src/api/appointments.ts` (`saveAppointment`, `AppointmentInput`, `Appointment`),
  `apps/mobile/src/features/calendar/calendarDates.ts` (`startOfIsraelDayUtc` — the composer builds on it).
- **Relevance:** the write payload + the Asia/Jerusalem date math the `startAt` composer extends.

### ₪ ↔ agorot conversion

- **Location:** the calculator's price handling (e.g. `apps/mobile/src/features/calculator/**`, ×100 to
  integer agorot). The editor reuses this convention for `agreedPriceAgorot`.
