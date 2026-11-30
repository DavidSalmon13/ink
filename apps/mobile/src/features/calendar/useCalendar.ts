import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { listAppointmentsByRange, type Appointment } from '@/api/appointments';
import { useApiClient } from '@/auth/AuthProvider';

import { weekRange } from './calendarDates';

/** Every appointment range query lives under this key. */
export const appointmentsKey = ['appointments'] as const;
export const appointmentRangeKey = (from: string, to: string) =>
  [...appointmentsKey, 'range', from, to] as const;

/**
 * The live appointments of the Sunday-start Israel week containing `date` (calendar-view AC2, AC5). One
 * week-range query backs both the iPhone day view (filtered to the selected day) and the iPad week grid;
 * the previous week stays on screen while the next one loads. Each appointment carries the server's
 * computed `passed` flag — the screen reads it, never recomputes "passed".
 */
export function useWeekAppointments(date: Date) {
  const api = useApiClient();
  const { from, to } = weekRange(date);
  return useQuery<Appointment[]>({
    queryKey: appointmentRangeKey(from, to),
    queryFn: () => listAppointmentsByRange(api, from, to),
    placeholderData: keepPreviousData,
  });
}
