# References for Appointment Editor

## Related Specs

- **[Related]** [../2026-11-30-calendar-view/spec.md](../2026-11-30-calendar-view/spec.md) — owns `apps/mobile/src/features/calendar/**` and `CalendarScreen.tsx`. Its AC7 shipped the "תור חדש" create buttons and the appointment-tap handlers **inert, explicitly for this spec**. appointment-editor wires them (prose-scoped in its `> Covers:` line), mirroring how `marketing-consent` edited the consent row in `ClientCard.tsx` without owning the whole file.
- **[Related]** [../2026-11-29-appointment-api/spec.md](../2026-11-29-appointment-api/spec.md) — owns the API this modal calls: `saveAppointment(api, id, input)` → `PUT /appointments/{id}`, plus the `Appointment` / `AppointmentInput` types in `apps/mobile/src/api/appointments.ts`.
- **[Related]** (future candidate specs) `book-from-quote` — owns the saved-quote picker, its auto-fill, and the "קביעת תור" entry point, deferred out of this spec; `cancel-postpone` — owns the cancel/postpone/delete action and its income/tattoo propagation.

## Design

- `design/pages/CalendarNewAppointment.html` (iPhone, 393×852) — the "תור חדש" center-screen modal: client picker, saved-quote field (deferred here), date / start-time / duration / price grid, description textarea, ביטול / שמירת תור footer, header X.
- `design/pages/CalendarNewAppointment.ipad.html` (iPad, 1180×820) — identical modal, `max-width:460px` (vs iPhone 353px) over the sidebar + week-grid background.
- **Deviations recorded:** no separate **edit** mockup exists → edit reuses the "new" layout with an `עריכת תור` title. The mockup has **no notes field** and **no status toggle** → both omitted. Date/time/duration are plain text inputs in the mockup → built from `Field`, no native picker.

## Similar Implementations

### ClientFormModal — modal/form blueprint

- **Location:** `apps/mobile/src/features/clients/ClientFormModal.tsx`
- **Relevance:** the exact structure to clone — `Modal` shell, parent mounts/unmounts (key per open), `const [id] = useState(() => client?.id ?? Crypto.randomUUID())` + `version` for create-vs-edit, curried `set()` form state, `save.mutateAsync`, footer as an array of two `block` Buttons.
- **Key patterns:** three-layer error handling (version_conflict reload via `conflictCurrent`; `validation_failed` → inline field messages; toast-level errors from the hook); Save `disabled` until required field present.

### ClientPicker — client select + inline create

- **Location:** `apps/mobile/src/features/quotes/ClientPicker.tsx`
- **Relevance:** reuse as-is. `({ value, onChange })`, debounced server search, picked-client pill with clear, and an embedded "לקוח חדש" → `ClientFormModal` that auto-selects the new client. Wiring example: `QuoteSave.tsx:63`.

### useSaveClient / useSaveQuote — mutation-hook template

- **Location:** `apps/mobile/src/features/clients/useClients.ts:58` · `apps/mobile/src/features/quotes/useSaveQuote.ts:31`
- **Relevance:** template for `useSaveAppointment` — `useMutation({ mutationFn, onSuccess: await invalidate, onError: conflict/offline/failed toasts })`; Hebrew message constants at the top; `conflictCurrent` helper in `useClients.ts:30`.

### Cache keys to invalidate

- **Calendar:** `appointmentsKey = ['appointments']` — `apps/mobile/src/features/calendar/useCalendar.ts:9`.
- **Client-card counts:** `clientSummaryKey(id)` — `apps/mobile/src/features/clients/card/useClientCard.ts:12`.

### Israel-time helpers (reuse, do not reinvent)

- **Location:** `apps/mobile/src/features/calendar/calendarDates.ts`
- **Relevance:** `startOfIsraelDayUtc`, `israelClock`, `formatIsraelTime` compose/parse `startAt` in Asia/Jerusalem. CLAUDE.md mandates Israel-time boundaries — build `appointmentTime.ts` on these, don't add a date library.
