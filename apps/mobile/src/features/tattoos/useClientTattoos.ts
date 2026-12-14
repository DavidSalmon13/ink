import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { NetworkError } from '@/api/client';
import { deleteTattoo, listTattoosByClient, type Tattoo } from '@/api/tattoos';
import { useApiClient } from '@/auth/AuthProvider';
import { clientSummaryKey } from '@/features/clients/card/useClientCard';
import { useToast } from '@/ui';

/** Every tattoo query (lists and single records) lives under this key; the list is keyed by client. */
export const tattoosKey = ['tattoos'] as const;
export const tattooListKey = (clientId: string) => [...tattoosKey, 'list', clientId] as const;
/** A single tattoo's cache key, under the shared `tattoosKey` so the list and the record stay siblings. */
export const tattooDetailKey = (id: string) => [...tattoosKey, 'detail', id] as const;

export const DELETE_FAILED_MESSAGE = 'הקעקוע לא נמחק. נסו שוב.';
export const OFFLINE_DELETE_MESSAGE = 'אין חיבור לאינטרנט. הקעקוע לא נמחק.';

/**
 * A client's visible tattoos for the card's Tattoos tab (tattoos-tab AC1): manual tattoos plus appointment-linked
 * ones whose appointment has passed, newest-first as the API returns them, under the same `tattooListKey(clientId)`
 * the save and photo flows invalidate — so adding a tattoo or attaching a photo refreshes this list automatically.
 */
export function useClientTattoos(clientId: string) {
  const api = useApiClient();
  return useQuery<Tattoo[]>({
    queryKey: tattooListKey(clientId),
    queryFn: () => listTattoosByClient(api, clientId),
  });
}

export interface DeleteTattooVars {
  /** The tattoo to soft-delete. */
  id: string;
  /** The owning client, so the right list and summary are invalidated on success. */
  clientId: string;
}

/**
 * Soft-deletes a tattoo (tattoos-tab AC8) and invalidates that client's list and summary so the row leaves the tab
 * and the "קעקועים שבוצעו" count drops. Delete is idempotent server-side, so a retry is safe; an offline or failed
 * delete shows a Hebrew toast and the confirm dialog stays open.
 */
export function useDeleteTattoo() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ id }: DeleteTattooVars) => deleteTattoo(api, id),
    onSuccess: async (_result, { clientId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: tattooListKey(clientId) }),
        queryClient.invalidateQueries({ queryKey: clientSummaryKey(clientId) }),
      ]);
    },
    onError: (error) => {
      toast.show(error instanceof NetworkError ? OFFLINE_DELETE_MESSAGE : DELETE_FAILED_MESSAGE, { kind: 'error' });
    },
  });
}
