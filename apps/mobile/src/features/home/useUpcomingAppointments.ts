import { useQuery } from '@tanstack/react-query';

import { listAppointmentsByRange, type Appointment } from '@/api/appointments';
import { useApiClient } from '@/auth/AuthProvider';
import { dayRange } from '@/features/calendar/calendarDates';

/** The Home upcoming query, namespaced under the shared `appointments` key (see `useCalendar`). */
export const upcomingAppointmentsKey = ['appointments', 'upcoming'] as const;

/** How many upcoming appointments the Home section shows (home-upcoming AC1). */
export const UPCOMING_LIMIT = 3;

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/**
 * The soonest `limit` upcoming appointments in `rows` (home-upcoming AC1): live rows that are still
 * `scheduled` and not yet `passed`, ordered by `startAt` ascending, capped to `limit`. "passed" is the
 * server's computed flag — never recomputed here. Pure, so it is reused as the query `select` and tested directly.
 */
export function selectUpcoming(rows: Appointment[], limit = UPCOMING_LIMIT): Appointment[] {
  return rows
    .filter((a) => a.status === 'scheduled' && !a.passed)
    .slice()
    .sort((a, b) => a.startAt.localeCompare(b.startAt))
    .slice(0, limit);
}

/**
 * The next three upcoming appointments for the Home screen (home-upcoming AC1): the soonest not-yet-passed
 * scheduled visits across any future day, earliest first. One forward-range query from the start of today
 * (Asia/Jerusalem, via `dayRange`) to a far horizon (now + 1 year); `selectUpcoming` filters, sorts and caps
 * on the device, so the Home list reuses the existing `/appointments?from=&to=` endpoint with no backend change.
 */
export function useUpcomingAppointments() {
  const api = useApiClient();
  const now = new Date();
  const from = dayRange(now).from;
  const to = new Date(now.getTime() + ONE_YEAR_MS).toISOString();
  return useQuery({
    queryKey: upcomingAppointmentsKey,
    queryFn: () => listAppointmentsByRange(api, from, to),
    select: (rows: Appointment[]) => selectUpcoming(rows),
  });
}
