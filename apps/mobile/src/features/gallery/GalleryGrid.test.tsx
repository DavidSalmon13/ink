// covers work-gallery AC5–AC8 (T5/T6): the grid's states ladder (loading / error+retry / empty) and the grid
// body rendering one cell per item in the API's newest-first order, each opening the lightbox. task T8.
import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';

import type { GalleryItem } from '@/api/gallery';

import { GalleryGrid } from './GalleryGrid';

// Newest-first, as the server orders it — the grid renders cells in this order.
const ITEMS: GalleryItem[] = [
  { tattooId: 't-newer', clientId: 'c-1', attachmentId: 'a-newer', completedAt: '2026-12-10T10:00:00.000Z' },
  { tattooId: 't-older', clientId: 'c-1', attachmentId: 'a-older', completedAt: '2026-12-01T10:00:00.000Z' },
];

const mockRefetch = jest.fn();
let mockGallery: { data: GalleryItem[] | undefined; isError?: boolean; refetch?: () => unknown };
jest.mock('./useGallery', () => ({
  useGallery: () => mockGallery,
}));

// The real cell resolves its presigned photo URL via its own hook/provider; a light stand-in keeps this test
// about grid layout and the states ladder, and lets us assert order and taps by attachment id.
jest.mock('./GalleryCell', () => ({
  GalleryCell: ({ attachmentId, onPress }: { attachmentId: string; onPress?: () => void }) => {
    const { Pressable, Text } = require('react-native');
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`cell-${attachmentId}`} onPress={onPress}>
        <Text>{attachmentId}</Text>
      </Pressable>
    );
  },
}));
jest.mock('./PhotoLightbox', () => ({
  PhotoLightbox: ({ attachmentId }: { attachmentId: string }) => {
    const { Text } = require('react-native');
    return <Text>{`lightbox-${attachmentId}`}</Text>;
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeEach(() => {
  mockRefetch.mockReset();
  mockGallery = { data: ITEMS };
});

describe('GalleryGrid — states ladder (AC8)', () => {
  it('shows the loading state while the query is pending', async () => {
    mockGallery = { data: undefined };
    const view = await render(<GalleryGrid />);
    expect(view.getByLabelText('טוען…')).toBeTruthy();
  });

  it('shows the error state with a working retry', async () => {
    mockGallery = { data: undefined, isError: true, refetch: mockRefetch };
    const view = await render(<GalleryGrid />);

    expect(view.getByText('לא הצלחנו לטעון את הגלריה')).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'נסו שוב' }));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state when there is no photographed work', async () => {
    mockGallery = { data: [] };
    const view = await render(<GalleryGrid />);
    expect(view.getByText('עדיין אין עבודות בגלריה')).toBeTruthy();
  });
});

describe('GalleryGrid — grid body (AC5–AC7)', () => {
  it('renders one cell per item in the API newest-first order under the screen title', async () => {
    const view = await render(<GalleryGrid />);

    expect(view.getByText('גלריית עבודות')).toBeTruthy();
    const cells = view.getAllByLabelText(/^cell-/);
    expect(cells.map((c) => c.props.accessibilityLabel)).toEqual(['cell-a-newer', 'cell-a-older']);
  });

  it('opens the lightbox for the tapped photo', async () => {
    const view = await render(<GalleryGrid />);

    expect(view.queryByText('lightbox-a-newer')).toBeNull();
    await fireEvent.press(view.getByLabelText('cell-a-newer'));
    expect(view.getByText('lightbox-a-newer')).toBeTruthy();
  });
});
