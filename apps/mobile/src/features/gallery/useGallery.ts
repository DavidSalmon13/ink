import { useQuery } from '@tanstack/react-query';

import { listGallery, type GalleryItem } from '@/api/gallery';
import { useApiClient } from '@/auth/AuthProvider';

/** Every gallery query lives under this key. */
export const galleryKey = ['gallery'] as const;

/**
 * The work gallery (work-gallery AC1): all photographed completed work, each photo exactly once, newest-first as
 * the API returns it. Read-only — the gallery is derived server-side; this hook just reads it.
 */
export function useGallery() {
  const api = useApiClient();
  return useQuery<GalleryItem[]>({
    queryKey: galleryKey,
    queryFn: () => listGallery(api),
  });
}
