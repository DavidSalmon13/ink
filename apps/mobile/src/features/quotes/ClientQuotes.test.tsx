// covers book-from-quote AC6 — the client card's "קביעת תור" action navigates to the calendar tab with the
// quote's id (the param the calendar reads to open the editor pre-filled), mirroring the Calculator reopen and
// leaving the trash/row-press behaviour untouched. task T8 (external entry navigation).
import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';

import type { Quote } from '@/api/quotes';

import { ClientQuotes } from './ClientQuotes';

const QUOTE = {
  id: 'quote-77',
  title: 'ורד עם גבעול',
  createdAt: '2026-11-20T10:00:00.000Z',
  estimatedMinutesTotal: 120,
  finalPriceAgorot: 100000,
} as unknown as Quote;

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

// The quotes list + delete hook behind the tab, mocked at the module edge like the sibling component tests.
let mockQuotes: { data: Quote[] | undefined; isError?: boolean } = { data: [QUOTE] };
jest.mock('./useClientQuotes', () => ({
  useClientQuotes: () => mockQuotes,
  useDeleteQuote: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

beforeEach(() => {
  mockPush.mockReset();
  mockQuotes = { data: [QUOTE] };
});

describe('ClientQuotes — "קביעת תור" external entry point (AC6)', () => {
  it('navigates to the calendar tab with the quote id', async () => {
    const view = await render(<ClientQuotes clientId="c-1" />);

    await fireEvent.press(view.getByRole('button', { name: 'קביעת תור' }));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(tabs)/calendar',
      params: { quoteId: 'quote-77' },
    });
  });
});
