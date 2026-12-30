import type { ApiClient } from '@/api/client';

/**
 * One work-gallery entry (work-gallery AC2/AC4): a live, completed tattoo that has a photo. Carries just enough
 * to render the grid cell and resolve its photo — `tattooId`, `clientId`, the photo `attachmentId`, and the
 * effective `completedAt` (the linked appointment's end, or the manual `completedAt`). No monetary field: the
 * gallery never shows a price (epic invariant).
 */
export interface GalleryItem {
  tattooId: string;
  clientId: string;
  attachmentId: string;
  completedAt: string;
}

/**
 * The work gallery (work-gallery AC1): every live, completed tattoo that has a photo, each photo exactly once,
 * newest-first as the API returns it. Read-only; requires a valid session — throws ApiError `unauthorized`
 * without one.
 */
export function listGallery(api: ApiClient): Promise<GalleryItem[]> {
  return api.apiFetch<GalleryItem[]>('/gallery', { method: 'GET' });
}
