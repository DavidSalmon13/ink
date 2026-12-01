# Calendar View

> Epic: ../../epic.md
> Status: in-progress
> Branch: feat/calendar-appointments/calendar-view
> Covers: /calendar, apps/mobile/src/features/calendar/**, apps/mobile/app/(tabs)/calendar.tsx

## Overview

The read-only calendar surface of the calendar-appointments epic. It fills the existing "יומן" tab
(currently an app-shell placeholder) with a view of Aya's appointments, read from the appointment API
shipped by `appointment-api`. iPhone shows the single-day timeline (`Calendar.html`); iPad shows the
week grid with a sidebar (`Calendar.ipad.html`). Scheduled and cancelled appointments are rendered per
the mockups, "has it passed" is reflected via the Asia/Jerusalem now-line (the `passed` flag is
server-computed), and the standard loading/error/empty states apply. Creating, editing, and booking
appointments are out of scope — this spec only displays.

## Goals & User Stories

- As Aya, I can open the יומן tab and see my appointments for a day (iPhone) or a week (iPad) at a glance,
  so I know what my schedule looks like.
- As Aya, I can tell a cancelled appointment from a live one at a glance, and I never see a price on the
  calendar.
- As Aya, I can see where "now" is in the day, so I know what's already behind me and what's still ahead.
- As Aya, I can move to another day (iPhone week strip / iPad mini-month) and see that day's appointments.

## Acceptance Criteria

1. AC1: The יומן tab renders the day view on iPhone (per `Calendar.html`) and the week grid + sidebar on
   iPad (per `Calendar.ipad.html`) — matching layout, hierarchy, spacing, typography and Hebrew text,
   using tokens only, in light and dark mode.
2. AC2: Appointments for the visible day/week are loaded from the appointment API by date range
   (`listAppointmentsByRange`, Asia/Jerusalem day boundaries) and positioned on the hourly timeline
   (09:00–19:00) by `startAt` and `durationMinutes`. Each block is labelled with the client's name,
   resolved on the device from the cached clients list by `clientId` (a neutral fallback shows until
   the name loads or when the client is missing).
3. AC3: A cancelled appointment is shown dashed and struck-through with the mockup's text
   ("בוטל — לא נכלל בהכנסות" on iPhone, "בוטל" on iPad) — status conveyed by text, never color alone.
4. AC4: A "now" line marks the current Asia/Jerusalem time on today's column/timeline and appears on no
   other day.
5. AC5: Loading, error (with retry), and empty states render per the design system; pull-to-refresh and
   tab-focus refetch refresh the data.
6. AC6: The iPhone week-day strip and the iPad mini-month highlight the selected day; selecting another
   day re-renders that day's appointments, and strip days that have appointments show the mockup's dot.
7. AC7: The "תור חדש" button and tapping an appointment are present per the mockup but inert in this spec
   (wiring belongs to `appointment-editor`); view-mode toggles for un-mocked modes (iPhone week, iPad day,
   month) are rendered but inert. Every such deviation is recorded in the Changelog.
8. AC8: No prices or money values appear anywhere on the calendar (matches the mockups and the product rule).

## Technical Approach

- **Tab file (app-shell-owned placeholder):** replace the `<PlaceholderScreen title="יומן"/>` body in
  `apps/mobile/app/(tabs)/calendar.tsx` with `<CalendarScreen/>`; keep the file thin.
- **Feature module `apps/mobile/src/features/calendar/`:**
  - `calendarDates.ts` — pure Asia/Jerusalem helpers: Sunday-start week range `[from,to)` and day range for
    the API query, month label, hour-grid positioning (top/height from `startAt`+`durationMinutes` within
    the 09:00–19:00 window), and the now-line offset. Imports `APP_TIME_ZONE` from `@/ui/hebrewDate`;
    does not modify that file.
  - `useCalendar.ts` — TanStack Query hooks: `useWeekAppointments` keyed `['appointments','range',from,to]`
    over `listAppointmentsByRange(api, from, to)` with `keepPreviousData` (exposes appointments + status,
    reuses the server `passed` flag, never recomputes "passed"); and a cached client-name lookup that reuses
    the clients-list query/cache (`listClients`, key `['clients','list','']`) and exposes a `clientId → name`
    map — the appointment payload carries only `clientId`, so the calendar joins the name on the device
    rather than keeping its own copy of the roster.
  - `CalendarScreen.tsx` — renders the iPhone day view and the iPad week view, following the repo's
    existing iPhone/iPad responsive split (as `clients`/`client-card` do). Each appointment block shows the
    client name from the `clientId → name` map, with a neutral fallback ("לקוח/ה") while it loads or if the
    client is missing. Uses `src/ui` state components, `useTheme()` tokens, logical RTL edges, isolated LTR
    runs for times. "תור חדש" + appointment press are no-op/TODO; un-mocked toggle modes inert.
- **Data flow:** one week-range query backs both platforms — iPhone filters it to the selected day and
  derives strip dots; iPad renders the week grid and filters "today" for the sidebar list. The iPad
  mini-month is pure calendar math (no per-day appointment data in the mockup). Appointment payloads
  carry only `clientId`; the name on each block is joined on the device from the cached clients list
  (shared with the Clients tab), never fetched per appointment.
- **No writes, no money, no tattoo/income side effects** — all deferred to later specs/epics.

## Out of Scope

- Creating, editing, postponing or cancelling appointments (`appointment-editor`, `cancel-postpone`).
- Booking from a saved quote and the "קביעת תור" entry point (`book-from-quote`).
- Month view, iPhone week view, iPad day view — no mockups exist; deferred until designed.
- Tattoo auto-creation and monthly-income aggregation (completed-tattoos / My Data epics).
- The client-scoped appointment list on the client card (separate consumer of `listAppointmentsByClient`).

## Standards Applied

- [frontend/design-fidelity](../../../../../../standards/frontend/design-fidelity.md) — copy `Calendar.html`
  + `Calendar.ipad.html` exactly; tokens only; logical RTL; exact Hebrew; light/dark; status not by color
  alone; done means a simulator screenshot matches the mockup on iPhone and iPad.
- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch per spec, conventional
  commits scoped to the epic, PR via the pr skill.

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-11-30 | David Schwartzman | created | Initial shaping (Both; mocked views only, editor entry points inert) | — |
| 2026-12-01 | David Schwartzman | change | Resolve the client name shown on each appointment block on the device from the cached clients list by `clientId` — the appointment-api payload carries only `clientId`, not a name, but the mockups label every block with the client's name | — |
| 2026-12-01 | David Schwartzman | deviation | iPad week grid uses `layout.hourHeight` (50px) rows and a 44px hour-gutter rather than the `Calendar.ipad.html` 56px rows/gutter — appointments and the now-line stay internally consistent against the grid, so the difference is a minor vertical-density nit, accepted rather than adding an iPad-only metric. Recorded per design-fidelity "Done means" §3 (code review LOW finding). | — |
