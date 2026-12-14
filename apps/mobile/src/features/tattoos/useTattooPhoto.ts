import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getDownloadUrl, type AttachmentMeta, type UploadBody } from '@/api/attachments';
import { ApiError, NetworkError } from '@/api/client';
import { removeTattooPhoto, uploadAndAttachTattooPhoto, type Tattoo } from '@/api/tattoos';
import { useApiClient } from '@/auth/AuthProvider';
import { useToast } from '@/ui';

import { tattooDetailKey, tattooListKey, tattoosKey } from './useClientTattoos';

/** A tattoo photo's presigned download URL, keyed by attachment so the `TattooRow` thumbnail can render it. */
export const tattooPhotoUrlKey = (attachmentId: string) =>
  [...tattoosKey, 'photo-url', attachmentId] as const;

/**
 * Resolves a tattoo photo's presigned download URL for the row thumbnail (tattoos-tab AC1). Disabled when the
 * tattoo has no photo. The URL is valid 15 minutes server-side, so it is treated as fresh for 10 — comfortably
 * inside that window — and refetched afterwards rather than served stale.
 */
export function useTattooPhotoUrl(attachmentId: string | null) {
  const api = useApiClient();
  return useQuery({
    queryKey: tattooPhotoUrlKey(attachmentId ?? 'none'),
    queryFn: () => getDownloadUrl(api, attachmentId as string),
    enabled: attachmentId != null,
    staleTime: 10 * 60 * 1000,
  });
}

export const PHOTO_PERMISSION_MESSAGE = 'אין הרשאה לגשת לתמונות.';
export const PHOTO_SAVED_MESSAGE = 'התמונה נשמרה';
export const PHOTO_REMOVED_MESSAGE = 'התמונה הוסרה';
export const PHOTO_CONFLICT_MESSAGE = 'התמונה כבר משויכת לקעקוע אחר.';
export const PHOTO_OFFLINE_MESSAGE = 'אין חיבור לאינטרנט. התמונה לא נשמרה.';
export const PHOTO_FAILED_MESSAGE = 'התמונה לא נשמרה. נסו שוב.';
export const PHOTO_REMOVE_FAILED_MESSAGE = 'התמונה לא הוסרה. נסו שוב.';

export interface AttachTattooPhotoVars {
  /** The tattoo the photo belongs to. */
  tattooId: string;
  /** The owning client, so the right list is invalidated on success. */
  clientId: string;
  /** Device-generated UUID for the new attachment. */
  attachmentId: string;
  /** Image metadata (the `tattoo_photo` kind is set inside the upload flow). */
  meta: Omit<AttachmentMeta, 'kind'>;
  /** The image bytes (a Blob from the picker). */
  body: UploadBody;
}

/** Refreshes the row's photo state after a photo change: the record and the client's list. */
function invalidatePhoto(
  queryClient: ReturnType<typeof useQueryClient>,
  tattooId: string,
  clientId: string,
) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: tattooDetailKey(tattooId) }),
    queryClient.invalidateQueries({ queryKey: tattooListKey(clientId) }),
  ]);
}

/**
 * Uploads an image to R2 and attaches it as the tattoo's one photo (tattoos-tab AC6), replacing any existing photo.
 * On success a toast confirms it and the row flips from "העלאת תמונה" to its done status. A 409 `conflict` (the
 * attachment already backs another tattoo), an offline upload and any other failure each show their Hebrew toast.
 */
export function useAttachTattooPhoto() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ tattooId, attachmentId, meta, body }: AttachTattooPhotoVars): Promise<Tattoo> =>
      uploadAndAttachTattooPhoto(api, tattooId, attachmentId, meta, body),
    onSuccess: async (_saved, { tattooId, clientId }) => {
      toast.show(PHOTO_SAVED_MESSAGE);
      await invalidatePhoto(queryClient, tattooId, clientId);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'conflict') {
        toast.show(PHOTO_CONFLICT_MESSAGE, { kind: 'error' });
        return;
      }
      toast.show(error instanceof NetworkError ? PHOTO_OFFLINE_MESSAGE : PHOTO_FAILED_MESSAGE, { kind: 'error' });
    },
  });
}

export interface RemoveTattooPhotoVars {
  tattooId: string;
  clientId: string;
}

/**
 * Removes a tattoo's photo (tattoos-tab AC6). Idempotent on a live tattoo; on success the row returns to the
 * "העלאת תמונה" affordance. Offline or a failure shows a Hebrew toast.
 */
export function useRemoveTattooPhoto() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ tattooId }: RemoveTattooPhotoVars) => removeTattooPhoto(api, tattooId),
    onSuccess: async (_result, { tattooId, clientId }) => {
      toast.show(PHOTO_REMOVED_MESSAGE);
      await invalidatePhoto(queryClient, tattooId, clientId);
    },
    onError: (error) => {
      toast.show(error instanceof NetworkError ? PHOTO_OFFLINE_MESSAGE : PHOTO_REMOVE_FAILED_MESSAGE, {
        kind: 'error',
      });
    },
  });
}
