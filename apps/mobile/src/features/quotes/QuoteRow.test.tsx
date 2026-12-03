// covers book-from-quote AC6 — each saved-quote row offers a "קביעת תור" action that books from that quote,
// without disturbing the existing row press (reopen in the Calculator) or the trash action. tasks T7.
import { fireEvent, render } from '@testing-library/react-native';
import { describe, expect, it, jest } from '@jest/globals';
import React from 'react';

import type { Quote } from '@/api/quotes';

import { QuoteRow } from './QuoteRow';

const QUOTE = {
  id: 'quote-77',
  title: 'ורד עם גבעול',
  createdAt: '2026-11-20T10:00:00.000Z',
  estimatedMinutesTotal: 120,
  finalPriceAgorot: 100000,
} as unknown as Quote;

describe('QuoteRow — "קביעת תור" action (AC6)', () => {
  it('books from the quote without reopening it', async () => {
    const onBook = jest.fn();
    const onReopen = jest.fn();
    const view = await render(<QuoteRow quote={QUOTE} onBook={onBook} onReopen={onReopen} />);

    await fireEvent.press(view.getByRole('button', { name: 'קביעת תור' }));

    expect(onBook).toHaveBeenCalledWith(QUOTE);
    expect(onReopen).not.toHaveBeenCalled();
  });

  it('omits the action when no onBook handler is given', async () => {
    const view = await render(<QuoteRow quote={QUOTE} onReopen={jest.fn()} />);

    expect(view.queryByRole('button', { name: 'קביעת תור' })).toBeNull();
  });
});
