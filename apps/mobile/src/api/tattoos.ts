import { uploadAttachment, type AttachmentMeta, type UploadBody } from '@/api/attachments';
import type { ApiClient } from '@/api/client';

/**
 * A tattoo as the API returns it (tattoo-api AC5). `done` is the server's computed flag — never stored: for an
 * appointment-linked tattoo it is true when the appointment is `scheduled` and has passed; for a manual one
 * when `completedAt` is set. An appointment-linked tattoo (auto-created when its appointment is saved) carries
 * `appointmentId` and, per quote item, `quoteItemId`; a manual tattoo has both null and its own `completedAt`.
 * `photoAttachmentId` is filled by the tattoo-photo slice. Minutes are an integer.
 */
export interface Tattoo {
  id: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  clientId: string;
  appointmentId: string | null;
  quoteItemId: string | null;
  sketchId: string | null;
  description: string;
  bodyPlacement: string | null;
  actualMinutes: number | null;
  photoAttachmentId: string | null;
  completedAt: string | null;
  done: boolean;
}

/**
 * A manual tattoo to save (tattoo-api AC2). `version` is absent when creating and the last-seen version when
 * editing. `completedAt` is required — a manual tattoo is hand-entered historical work. Appointment-linked
 * tattoos are server-owned, so `appointmentId`/`quoteItemId` are not part of the input and are rejected by the
 * API if sent.
 */
export interface TattooInput {
  version?: number;
  clientId: string;
  description: string;
  bodyPlacement?: string | null;
  actualMinutes?: number | null;
  completedAt: string;
}

/**
 * Creates (no `version`, device-generated `id`) or updates (the last-seen `version`) a manual tattoo. Retrying
 * the same call is safe. Throws ApiError `version_conflict` with `details.current` when another device saved
 * first, `validation_failed` with `details.fields` for invalid input (including a sent `appointmentId`/
 * `quoteItemId`), and `not_found` when the client is unknown or deleted.
 */
export function saveTattoo(api: ApiClient, id: string, input: TattooInput): Promise<Tattoo> {
  return api.apiFetch<Tattoo>(`/tattoos/${id}`, { method: 'PUT', body: input });
}

/** One live tattoo with its computed `done`; ApiError `not_found` when it's unknown or deleted. */
export function getTattoo(api: ApiClient, id: string): Promise<Tattoo> {
  return api.apiFetch<Tattoo>(`/tattoos/${id}`, { method: 'GET' });
}

/**
 * A client's visible tattoos (tattoo-api AC6): manual tattoos plus appointment-linked ones whose appointment is
 * scheduled and has passed, ordered by effective completion time descending. Future and cancelled appointments'
 * tattoos are excluded.
 */
export function listTattoosByClient(api: ApiClient, clientId: string): Promise<Tattoo[]> {
  return api.apiFetch<Tattoo[]>(
    `/tattoos?clientId=${encodeURIComponent(clientId)}`,
    { method: 'GET' },
  );
}

/** Soft-deletes a tattoo (tattoo-api AC7). Idempotent: deleting twice, or an unknown id, succeeds. */
export function deleteTattoo(api: ApiClient, id: string): Promise<void> {
  return api.apiFetch<void>(`/tattoos/${id}`, { method: 'DELETE' });
}

/**
 * Attaches an already-uploaded `tattoo_photo` attachment to a tattoo (tattoo-photo AC1), replacing any photo it
 * already held (the swapped-out attachment is soft-deleted server-side). Works for appointment-linked and manual
 * tattoos; re-attaching the same `attachmentId` is a no-op. Throws ApiError `not_found` (unknown tattoo or
 * attachment), `validation_failed` (`details.fields.attachmentId` — not a tattoo photo), or `conflict` (the
 * attachment already backs another tattoo). Returns the updated tattoo with its `photoAttachmentId` set.
 */
export function attachTattooPhoto(api: ApiClient, id: string, attachmentId: string): Promise<Tattoo> {
  return api.apiFetch<Tattoo>(`/tattoos/${id}/photo`, { method: 'PUT', body: { attachmentId } });
}

/**
 * Removes a tattoo's photo and soft-deletes its attachment (tattoo-photo AC5). Idempotent on a live tattoo
 * (removing when there's no photo succeeds); throws ApiError `not_found` for an unknown or deleted tattoo.
 */
export function removeTattooPhoto(api: ApiClient, id: string): Promise<void> {
  return api.apiFetch<void>(`/tattoos/${id}/photo`, { method: 'DELETE' });
}

/**
 * The end-to-end photo flow (tattoo-photo AC9): records a `tattoo_photo` attachment and PUTs the bytes to its
 * presigned URL, then attaches it to the tattoo. `meta` carries the mime type, size and optional dimensions;
 * the `tattoo_photo` kind is set here. Returns the updated tattoo.
 */
export async function uploadAndAttachTattooPhoto(
  api: ApiClient,
  tattooId: string,
  attachmentId: string,
  meta: Omit<AttachmentMeta, 'kind'>,
  body: UploadBody,
): Promise<Tattoo> {
  await uploadAttachment(api, attachmentId, { ...meta, kind: 'tattoo_photo' }, body);
  return attachTattooPhoto(api, tattooId, attachmentId);
}
