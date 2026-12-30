// covers work-gallery AC4/AC1 — useGallery (T4): reads listGallery under galleryKey and surfaces the
// result / failure as React Query state. task T8.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactNode } from 'react';
import React from 'react';

import type { GalleryItem } from '@/api/gallery';

import { galleryKey, useGallery } from './useGallery';

const mockListGallery = jest.fn<() => Promise<GalleryItem[]>>();
jest.mock('@/api/gallery', () => ({
  listGallery: () => mockListGallery(),
}));
jest.mock('@/auth/AuthProvider', () => ({ useApiClient: () => ({}) }));

// Newest-first, exactly as the server returns it — the hook preserves that order.
const ITEMS: GalleryItem[] = [
  { tattooId: 't-2', clientId: 'c-1', attachmentId: 'a-2', completedAt: '2026-12-10T10:00:00.000Z' },
  { tattooId: 't-1', clientId: 'c-1', attachmentId: 'a-1', completedAt: '2026-12-01T10:00:00.000Z' },
];

async function renderGallery() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useGallery(), { wrapper });
}

beforeEach(() => {
  mockListGallery.mockReset();
});

describe('useGallery (T4)', () => {
  it('keys the query under galleryKey', () => {
    expect(galleryKey).toEqual(['gallery']);
  });

  it('returns the items from listGallery in the order the API gives them', async () => {
    mockListGallery.mockResolvedValue(ITEMS);
    const { result } = await renderGallery();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(ITEMS);
    expect(mockListGallery).toHaveBeenCalledTimes(1);
  });

  it('surfaces a load failure as isError with no data', async () => {
    mockListGallery.mockRejectedValue(new Error('boom'));
    const { result } = await renderGallery();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
  });
});
