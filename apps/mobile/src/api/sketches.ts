import type { ApiClient } from '@/api/client';

/** A sketch's effective status. `done` is computed by the server (a completed tattoo references it), never stored. */
export type SketchStatus = 'available' | 'reserved' | 'done';

/**
 * A sketch as the API returns it (sketch-api AC4). `status` is the effective status: `done` when a live
 * completed tattoo references the sketch, otherwise the stored `available` / `reserved`. `reservedForClientId`
 * is set exactly when the stored status is `reserved`. `imageAttachmentId` is filled by the sketch-photo slice.
 */
export interface Sketch {
  id: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  title: string;
  imageAttachmentId: string | null;
  status: SketchStatus;
  reservedForClientId: string | null;
  tags: string | null;
  notes: string | null;
}

/**
 * A sketch to save (sketch-api AC2). `version` is absent when creating and the last-seen version when editing.
 * `status` is `available` or `reserved` only — `done` is computed, so the API rejects it. `reservedForClientId`
 * must be present exactly when `status` is `reserved`, and must reference a live client.
 */
export interface SketchInput {
  version?: number;
  title: string;
  status: 'available' | 'reserved';
  reservedForClientId?: string | null;
  imageAttachmentId?: string | null;
  tags?: string | null;
  notes?: string | null;
}

/** Narrowing for the list query (sketch-api AC5). `status` filters by effective status; `q` searches title/tags. */
export interface SketchListQuery {
  status?: SketchStatus;
  q?: string;
}

/**
 * Creates (no `version`, device-generated `id`) or updates (the last-seen `version`) a sketch. Retrying the same
 * call is safe. Throws ApiError `version_conflict` with `details.current` when another device saved first, and
 * `validation_failed` with `details.fields` for invalid input (a blank/long title, a `done` status, or a
 * `reservedForClientId` that is missing, not allowed, or unknown).
 */
export function saveSketch(api: ApiClient, id: string, input: SketchInput): Promise<Sketch> {
  return api.apiFetch<Sketch>(`/sketches/${id}`, { method: 'PUT', body: input });
}

/** One live sketch with its computed effective `status`; ApiError `not_found` when it's unknown or deleted. */
export function getSketch(api: ApiClient, id: string): Promise<Sketch> {
  return api.apiFetch<Sketch>(`/sketches/${id}`, { method: 'GET' });
}

/**
 * Live sketches newest-first (sketch-api AC5), optionally filtered by effective `status` and searched by `q`
 * (case-insensitive substring of title or tags).
 */
export function listSketches(api: ApiClient, query: SketchListQuery = {}): Promise<Sketch[]> {
  const params = new URLSearchParams();
  if (query.status) {
    params.set('status', query.status);
  }
  if (query.q) {
    params.set('q', query.q);
  }
  const qs = params.toString();
  return api.apiFetch<Sketch[]>(`/sketches${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

/** Soft-deletes a sketch (sketch-api AC6). Idempotent: deleting twice, or an unknown id, succeeds. */
export function deleteSketch(api: ApiClient, id: string): Promise<void> {
  return api.apiFetch<void>(`/sketches/${id}`, { method: 'DELETE' });
}
