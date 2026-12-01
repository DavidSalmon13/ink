# Tasks — Calendar View

> Epic: calendar-appointments
> Spec: 2026-11-30-calendar-view
> Branch: feat/calendar-appointments/calendar-view
> PR: https://github.com/DavidSalmon13/ink/pull/92
> Reviewed: 2026-12-01 APPROVE

## Data & time

- [x] T1 `src/features/calendar/calendarDates.ts`: Asia/Jerusalem helpers — Sunday-start week/day range for
      the API query, month label, hour-grid position (top/height from startAt+durationMinutes in 09:00–19:00),
      now-line offset. Reuse `APP_TIME_ZONE` from `@/ui/hebrewDate` (AC2, AC4)
- [x] T2 `src/features/calendar/useCalendar.ts`: TanStack Query hook keyed `['appointments','range',from,to]`
      over `listAppointmentsByRange`, `keepPreviousData`; exposes appointments + status; reuses server `passed`
      (AC2, AC5)

## Screen

- [x] T3 `src/features/calendar/CalendarScreen.tsx` — iPhone day view (`Calendar.html`): header, day/week
      toggle (week inert), week-day strip with appointment dots + day select, 09:00–19:00 timeline with
      positioned appts labelled by client name (resolved via a cached clients lookup in `useCalendar.ts`,
      neutral fallback), cancelled styling + "בוטל — לא נכלל בהכנסות", now-line, inert "תור חדש" + appt press,
      loading/error/empty states (AC1–AC7)
- [x] T4 iPad week view (`Calendar.ipad.html`) in `CalendarScreen` via the repo's iPhone/iPad split:
      sidebar (title, inert "תור חדש", month prev/next, mini-month with selected-day/week highlight, "היום"
      list) + 7-column week grid with positioned appts labelled by client name (shared name map) + now-line
      + day/week/month toggle (un-mocked modes inert) + states (AC1, AC3–AC7)
- [x] T5 `apps/mobile/app/(tabs)/calendar.tsx`: replace the app-shell `<PlaceholderScreen>` body with
      `<CalendarScreen/>` (AC1)

## Verification

- [x] T6 Jest + @testing-library/react-native tests `apps/mobile/__tests__/calendar.test.tsx`: day renders
      its appointments, client-name label + fallback, cancelled text/styling, now-line on today only,
      loading/error/empty, inert button/toggle (testing skill) (AC1–AC8)
- [x] T7 Run QA against acceptance criteria (qa skill) (AC1–AC8) — PASS WITH NOTES (see qa-report.md)
