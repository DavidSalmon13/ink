# References for Home Upcoming Appointments

## Related Specs

- **[Related]** [../../../../epics/foundation/specs/2026-11-16-app-shell/spec.md](../../../../epics/foundation/specs/2026-11-16-app-shell/spec.md)
  — owns the Home shell (`app/(tabs)/index.tsx`). It built the "התורים הקרובים · היום" section as an empty-state
  placeholder (AC10) and deferred the live data to the Calendar epic (Out of Scope). This spec fills that section;
  the one-line slot edit to `index.tsx` is a related touch, not an ownership claim (kept separate so app-shell
  keeps the Home shell and this spec owns only `features/home/**`).
- **[Related]** [../2026-11-30-calendar-view/spec.md](../2026-11-30-calendar-view/spec.md) — owns the appointment
  timeline. This spec reuses its `useClientNames()` (clientId→name map, shared Clients cache), `dayRange`, and
  `formatIsraelTime` rather than duplicating them.
- **[Related]** [../2026-11-29-appointment-api/spec.md](../2026-11-29-appointment-api/spec.md) — the data source:
  `GET /appointments?from=&to=` (`listAppointmentsByRange`) and the server-computed `passed` flag this spec reads.

## Design

- `design/pages/Home.html` — the "התורים הקרובים · היום" section (the `section[aria-labelledby="up"]` card of
  rows). No `Home.ipad.html` exists; the iPad pane reuses the iPhone composition (deviation reused from prior Home
  work, recorded in the Changelog if a screenshot pass surfaces differences).

## Similar Implementations

### Calendar week data + client-name join

- **Location:** `apps/mobile/src/features/calendar/useCalendar.ts`, `calendarDates.ts`
- **Relevance:** `useWeekAppointments` is the model for the upcoming hook (range query + `keepPreviousData`);
  `useClientNames` is reused verbatim; `dayRange`/`formatIsraelTime` give the Asia/Jerusalem bounds and time label.
- **Key patterns:** read the server `passed` flag (never recompute "passed"); join client names on-device from the
  shared Clients cache; query-key namespacing under `appointmentsKey`.

### Additive slot into a shell screen

- **Location:** `apps/mobile/src/features/quotes/` mounted into `src/features/calculator/CalculatorScreen.tsx`
  (save-quote spec).
- **Relevance:** the precedent for one feature rendering into another spec's screen via a slot, recorded as a
  related touch rather than an ownership transfer — the same move `index.tsx` makes here.

### UI building blocks

- **Location:** `src/ui` (`Card`, `Row`, `Icon`, `SectionHeader`, `EmptyState`, `Button`), `src/theme/Num`,
  `src/ui/hebrewDate.ts`.
- **Relevance:** the row card, section header, empty state, chevron icon, and isolated LTR number/time runs all
  exist; the component composes them per the mockup.
