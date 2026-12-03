import { useMutation, useQueryClient } from '@tanstack/react-query';

import { saveAppointment, type Appointment, type AppointmentInput } from '@/api/appointments';
import { ApiError, NetworkError } from '@/api/client';
import { useApiClient } from '@/auth/AuthProvider';
// The leaf module, not the calendar barrel: this avoids pulling CalendarScreen into the save path and any
// feature cycle. `appointmentsKey` is the root every calendar range query lives under (calendar-view).
import { appointmentsKey } from '@/features/calendar/useCalendar';
import { useToast } from '@/ui';

/** A single appointment's cache key, a sibling of the range queries under the shared `appointmentsKey`. */
export const appointmentDetailKey = (id: string) => [...appointmentsKey, 'detail', id] as const;

export const SAVED_MESSAGE = 'התור נשמר';
export const CONFLICT_MESSAGE = 'התור עודכן במכשיר אחר. נסו שוב.';
export const OFFLINE_SAVE_MESSAGE = 'אין חיבור לאינטרנט. התור לא נשמר.';
export const SAVE_FAILED_MESSAGE = 'התור לא נשמר. נסו שוב.';

export interface SaveAppointmentVars {
  /** The device-generated UUID when creating; the appointment's id when editing. */
  id: string;
  input: AppointmentInput;
}

/**
 * Create or edit an appointment (AC7), mirroring `useSaveQuote`. On success a toast confirms it, the saved
 * record (with its fresh `version`) seeds the detail cache so a reopened appointment's next save sends the
 * current version, and every cached calendar range is invalidated so the board refetches. A 409
 * `version_conflict`, an offline save and any other failure (including `validation_failed`) each show their
 * Hebrew toast; the mutation still rejects so the editor reads the thrown error to map fields / stay open.
 */
export function useSaveAppointment() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: ({ id, input }: SaveAppointmentVars) => saveAppointment(api, id, input),
    onSuccess: async (saved: Appointment) => {
      toast.show(SAVED_MESSAGE);
      queryClient.setQueryData(appointmentDetailKey(saved.id), saved);
      await queryClient.invalidateQueries({ queryKey: appointmentsKey });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'version_conflict') {
        toast.show(CONFLICT_MESSAGE, { kind: 'error' });
        return;
      }
      if (error instanceof NetworkError) {
        toast.show(OFFLINE_SAVE_MESSAGE, { kind: 'error' });
        return;
      }
      toast.show(SAVE_FAILED_MESSAGE, { kind: 'error' });
    },
  });
}
