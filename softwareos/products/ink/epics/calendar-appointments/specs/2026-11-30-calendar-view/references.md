# References for Calendar View

## Design

- `design/pages/Calendar.html` — iPhone day view (393×852): header, יום/שבוע toggle, week-day strip,
  09:00–19:00 timeline, cancelled styling, now-line, tabbar.
- `design/pages/Calendar.ipad.html` — iPad week view (1180×820): sidebar (title, "תור חדש", month nav,
  mini-month, "היום" list) + 7-column week grid + now-line + יום/שבוע/חודש toggle.
- **No mockup exists** for month view, iPhone week view, or iPad day view — deferred (see spec Out of Scope);
  the toggle controls for those states are rendered but inert, recorded in the spec Changelog.

## Related Specs

- **[Related]** [foundation/app-shell](../../../foundation/epics/app-shell) — owns
  `apps/mobile/app/(tabs)/**`, including the `calendar.tsx` placeholder this spec fills. Planned handoff:
  calendar-view edits only that one file's body to render `<CalendarScreen/>`; the tab scaffold, `TopNav`
  registration and `src/ui/**` stay app-shell's.
- **[Related]** [appointment-api](../2026-11-29-appointment-api/spec.md) — provides
  `apps/mobile/src/api/appointments.ts` (`listAppointmentsByRange`, `Appointment` type) and the
  server-computed `passed` flag this screen consumes. Read-only dependency, no coverage overlap.

## Similar Implementations

### Clients list / card (mobile feature screen pattern)

- **Location:** `apps/mobile/src/features/clients/` (`useClients.ts`, `ClientsList.tsx`),
  `apps/mobile/src/features/card/useClientCard.ts`, `apps/mobile/app/(tabs)/clients.tsx`.
- **Relevance:** closest precedent for a tab-hosted, query-backed, read-only list screen.
- **Key patterns:** `useApiClient()` from `@/auth/AuthProvider`; namespaced query-key factories;
  `keepPreviousData`; the `data === undefined → ErrorState/LoadingState`, `length === 0 → EmptyState`
  rendering ladder (`ClientsList.tsx:85`); `ScrollView` + `RefreshControl` + `useFocusEffect` refetch.

### UI + theme primitives

- **Location:** `apps/mobile/src/ui/States.tsx` (`LoadingState`/`ErrorState`/`EmptyState`/`Skeleton`),
  `src/ui/` barrel (`Row`, `Card`, `SectionHeader`, `Button`), `src/theme` (`useTheme`, `Text`, `Num`),
  `src/theme/rtl.ts` (`applyRTL`).
- **Relevance:** all calendar styling comes from these tokens/components — no hard-coded values.

### Time helper

- **Location:** `apps/mobile/src/ui/hebrewDate.ts` — `APP_TIME_ZONE = 'Asia/Jerusalem'`, `formatMonthYear`,
  `formatDayDate`.
- **Relevance:** reuse `APP_TIME_ZONE` and the `Intl.DateTimeFormat`+`formatToParts` approach from the new
  `calendarDates.ts`; do not edit this app-shell-owned file.

### Test harness

- **Location:** `apps/mobile/__tests__/clients.test.tsx`; script `npm test` (jest-expo +
  @testing-library/react-native).
- **Relevance:** copy its mocking (mock `@/auth/AuthProvider` over a mocked `fetch`, mock `expo-router`
  `useFocusEffect`, wrap render in SafeAreaProvider + QueryClientProvider + ToastProvider).
