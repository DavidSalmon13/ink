// covers book-from-quote AC2 (the picker lists the client's saved quotes; inert with no client) and AC5
// (a linked quote shows + can be cleared). tasks T3 (these failing tests) + the QuotePickerField that makes
// them pass. Mirrors AppointmentEditorModal.test.tsx: renders standalone, the quotes query mocked at its leaf
// module so the list renders synchronously.
import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';

import type { Quote } from '@/api/quotes';

import { QUOTE_PICKER, QuotePickerField } from './QuotePickerField';

function makeQuote(over: Partial<Quote> = {}): Quote {
  return {
    id: 'q-1',
    version: 1,
    createdAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
    clientId: 'c-1',
    title: 'ורד עם גבעול',
    notes: null,
    discountType: 'none',
    discountValue: 0,
    extraNeedles: 0,
    priceOverrideAgorot: null,
    computedPriceAgorot: 100000,
    finalPriceAgorot: 100000,
    estimatedMinutesTotal: 120,
    items: [],
    ...over,
  };
}

let mockQuotes: { data: Quote[] | undefined; isError?: boolean } = { data: [] };
jest.mock('@/features/quotes/useClientQuotes', () => ({
  useClientQuotes: () => mockQuotes,
}));

beforeEach(() => {
  mockQuotes = { data: [] };
});

describe('QuotePickerField — selecting a saved quote (AC2, AC5)', () => {
  it('shows the label and is inert with no client chosen', async () => {
    const onChange = jest.fn();
    const view = await render(<QuotePickerField clientId={null} value={null} onChange={onChange} />);

    expect(view.getByText(/הצעת מחיר שמורה/)).toBeTruthy();
    expect(view.getByLabelText(QUOTE_PICKER.open)).toBeDisabled();
  });

  it('opens the picker and lists the client\'s quotes once a client is chosen', async () => {
    mockQuotes = { data: [makeQuote({ id: 'q-a', title: 'דרקון' }), makeQuote({ id: 'q-b', title: 'ורד' })] };
    const view = await render(<QuotePickerField clientId="c-1" value={null} onChange={jest.fn()} />);

    await fireEvent.press(view.getByLabelText(QUOTE_PICKER.open));

    expect(view.getByText('בחירת הצעת מחיר')).toBeTruthy();
    expect(view.getByText(/דרקון/)).toBeTruthy();
    expect(view.getByText(/ורד/)).toBeTruthy();
  });

  it('calls onChange with the chosen quote', async () => {
    const chosen = makeQuote({ id: 'q-a', title: 'דרקון' });
    mockQuotes = { data: [chosen] };
    const onChange = jest.fn();
    const view = await render(<QuotePickerField clientId="c-1" value={null} onChange={onChange} />);

    await fireEvent.press(view.getByLabelText(QUOTE_PICKER.open));
    await fireEvent.press(view.getByLabelText('דרקון'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(chosen);
  });

  it('shows an empty state when the client has no quotes', async () => {
    mockQuotes = { data: [] };
    const view = await render(<QuotePickerField clientId="c-1" value={null} onChange={jest.fn()} />);

    await fireEvent.press(view.getByLabelText(QUOTE_PICKER.open));

    expect(view.getByText(QUOTE_PICKER.empty)).toBeTruthy();
  });

  it('shows the linked quote summary + the prefill hint, and clears on request', async () => {
    const onChange = jest.fn();
    const view = await render(
      <QuotePickerField clientId="c-1" value={makeQuote({ title: 'ורד עם גבעול' })} onChange={onChange} />,
    );

    expect(view.getByText(/ורד עם גבעול/)).toBeTruthy();
    expect(view.getByText(QUOTE_PICKER.hint)).toBeTruthy();

    await fireEvent.press(view.getByLabelText(QUOTE_PICKER.clear));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
