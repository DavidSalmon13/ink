import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError, NetworkError } from '@/api/client';
import { saveTattoo, type Tattoo, type TattooInput } from '@/api/tattoos';
import { useApiClient } from '@/auth/AuthProvider';
import { clientSummaryKey } from '@/features/clients/card/useClientCard';
import { useToast } from '@/ui';

import { tattooDetailKey, tattooListKey } from './useClientTattoos';

export const SAVED_MESSAGE = 'הקעקוע נשמר';
export const CONFLICT_MESSAGE = 'הקעקוע עודכן במכשיר אחר. נסו שוב.';
export const OFFLINE_SAVE_MESSAGE = 'אין חיבור לאינטרנט. הקעקוע לא נשמר.';
export const SAVE_FAILED_MESSAGE = 'הקעקוע לא נשמר. נסו שוב.';

/** The current record a 409 `version_conflict` carries in `details.current`, if this error is one. */
export function conflictCurrent(error: unknown): Tattoo | null {
  if (error instanceof ApiError && error.code === 'version_conflict') {
    const current = error.details?.current;
    if (current && typeof current === 'object') return current as Tattoo;
  }
  return null;
}

export interface SaveTattooVars {
  /** The device-generated UUID when creating; the tattoo's id when editing. */
  id: string;
  input: TattooInput;
}

/**
 * Create or edit a manual tattoo (tattoos-tab AC4), mirroring `useSaveQuote`. On success a toast confirms it, the
 * record is seeded with the saved version, and the client's tattoo list plus summary (the "קעקועים שבוצעו" tile and
 * the tab count) are invalidated so the card refreshes. A 409 `version_conflict`, an offline save and any other
 * non-validation failure each show their Hebrew toast; `validation_failed` is left to the form, which shows the
 * fields inline. The thrown error reaches the form's catch (via `mutateAsync`) so it can reseed from
 * `conflictCurrent` (AC5).
 */
export function useSaveTattoo() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: ({ id, input }: SaveTattooVars) => saveTattoo(api, id, input),
    onSuccess: async (saved: Tattoo) => {
      toast.show(SAVED_MESSAGE);
      queryClient.setQueryData(tattooDetailKey(saved.id), saved);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: tattooListKey(saved.clientId) }),
        queryClient.invalidateQueries({ queryKey: clientSummaryKey(saved.clientId) }),
      ]);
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
      // The form shows validation_failed inline; everything else gets the generic toast.
      if (error instanceof ApiError && error.code === 'validation_failed') return;
      toast.show(SAVE_FAILED_MESSAGE, { kind: 'error' });
    },
  });
}
