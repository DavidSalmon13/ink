import type { ApiClient } from '@/api/client';

/** Whether a visit is still booked or has been cancelled (appointment-api AC6). */
export type AppointmentStatus = 'scheduled' | 'cancelled';

/**
 * An appointment as the API returns it (appointment-api AC3). Money is integer agorot and `durationMinutes`
 * an integer. `passed` is the server's computed flag — `status === 'scheduled'` and the visit's end is in the
 * past — never stored and never sent back on a save. `quoteId` is null for a walk-in with no linked quote.
 */
export interface Appointment {
  id: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  clientId: string;
  quoteId: string | null;
  startAt: string;
  durationMinutes: number;
  agreedPriceAgorot: number;
  description: string;
  status: AppointmentStatus;
  notes: string | null;
  passed: boolean;
}

/**
 * The appointment to save (appointment-api AC2). `version` is absent when creating and the last-seen version
 * when editing. `quoteId` is optional (a walk-in has none); `status` defaults to `scheduled` server-side when
 * omitted. `passed` is never part of the input — the server computes it.
 */
export interface AppointmentInput {
  version?: number;
  clientId: string;
  quoteId?: string | null;
  startAt: string;
  durationMinutes: number;
  agreedPriceAgorot: number;
  description: string;
  status?: AppointmentStatus;
  notes?: string | null;
}

/**
 * Creates (no `version`, device-generated `id`) or updates (the last-seen `version`) an appointment. Retrying
 * the same call is safe. Throws ApiError `version_conflict` with `details.current` when another device saved
 * first, `validation_failed` with `details.fields` for invalid input, and `not_found` when the client or the
 * linked quote is unknown or deleted.
 */
export function saveAppointment(api: ApiClient, id: string, input: AppointmentInput): Promise<Appointment> {
  return api.apiFetch<Appointment>(`/appointments/${id}`, { method: 'PUT', body: input });
}

/** One live appointment; ApiError `not_found` when it's unknown or deleted. */
export function getAppointment(api: ApiClient, id: string): Promise<Appointment> {
  return api.apiFetch<Appointment>(`/appointments/${id}`, { method: 'GET' });
}

/** A client's live appointments ordered by `startAt` (for the client card) (appointment-api AC4). */
export function listAppointmentsByClient(api: ApiClient, clientId: string): Promise<Appointment[]> {
  return api.apiFetch<Appointment[]>(
    `/appointments?clientId=${encodeURIComponent(clientId)}`,
    { method: 'GET' },
  );
}

/**
 * Live appointments whose `startAt` falls in the half-open `[from, to)` range (for the calendar month view)
 * (appointment-api AC4). `from` and `to` are ISO-8601 instants.
 */
export function listAppointmentsByRange(api: ApiClient, from: string, to: string): Promise<Appointment[]> {
  return api.apiFetch<Appointment[]>(
    `/appointments?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    { method: 'GET' },
  );
}

/** Soft-deletes an appointment (appointment-api AC5). Idempotent: deleting twice, or an unknown id, succeeds. */
export function deleteAppointment(api: ApiClient, id: string): Promise<void> {
  return api.apiFetch<void>(`/appointments/${id}`, { method: 'DELETE' });
}
