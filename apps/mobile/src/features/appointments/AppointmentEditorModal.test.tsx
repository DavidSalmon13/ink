// covers AC2 (create-mode date prefilled), AC4 (client via picker, required), AC5 (invalid date blocked
// with inline error, never saved), AC6 (description required ≤200), AC8 (save disabled until valid; cancel
// discards without calling the API), AC9 (no status/delete/notes controls — the saved-quote row is now wired
// by book-from-quote); tasks T4 (these failing tests) + T9/T10 (the modal + submit wiring that make them pass).
//
// The repo's first component test. useTheme reads useColorScheme with no provider, so the modal renders
// standalone; the client picker and the save hook are mocked at the module edge. EDITOR_ERRORS is imported
// from the modal so the inline-error assertions track the real copy instead of pinning literals here.
import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';

import type { Appointment } from '@/api/appointments';
import type { Client } from '@/api/clients';
import type { Quote } from '@/api/quotes';

import { AppointmentEditorModal, EDITOR_ERRORS } from './AppointmentEditorModal';
import { QUOTE_PICKER } from './QuotePickerField';

const mockMutateAsync = jest.fn<(...args: unknown[]) => Promise<Appointment>>();
let mockIsPending = false;

// A fake client picker: a button that picks a stub client, and the picked name as text.
const STUB_CLIENT = { id: 'client-stub', name: 'מאיה לוי', version: 1 };
const PICK_CLIENT = 'בחירת לקוח (מדומה)';

jest.mock('@/features/clients', () => {
  const React_ = require('react');
  const { Pressable, Text } = require('react-native');
  return {
    ClientPicker: ({ value, onChange }: { value: { name: string } | null; onChange: (c: unknown) => void }) =>
      React_.createElement(
        React_.Fragment,
        null,
        React_.createElement(Text, null, value ? value.name : 'אין לקוח'),
        React_.createElement(Pressable, {
          accessibilityRole: 'button',
          accessibilityLabel: 'בחירת לקוח (מדומה)',
          onPress: () => onChange({ id: 'client-stub', name: 'מאיה לוי', version: 1 }),
        }),
      ),
  };
});

jest.mock('./useSaveAppointment', () => ({
  useSaveAppointment: () => ({ mutateAsync: mockMutateAsync, isPending: mockIsPending }),
}));

// The quotes list behind the saved-quote picker (book-from-quote); one quote the test can select.
let mockQuotes: { data: Quote[] | undefined; isError?: boolean } = { data: [] };
jest.mock('@/features/quotes/useClientQuotes', () => ({
  useClientQuotes: () => mockQuotes,
  useQuote: () => ({ data: undefined }),
}));

const QUOTE: Quote = {
  id: 'quote-77',
  version: 2,
  createdAt: '2026-11-20T10:00:00.000Z',
  updatedAt: '2026-11-20T10:00:00.000Z',
  clientId: 'client-stub',
  title: 'ורד עם גבעול + דובדבנים',
  notes: null,
  discountType: 'none',
  discountValue: 0,
  extraNeedles: 0,
  priceOverrideAgorot: null,
  computedPriceAgorot: 100000,
  finalPriceAgorot: 100000,
  estimatedMinutesTotal: 120,
  items: [],
};

const DAY = new Date('2026-07-15T09:00:00.000Z'); // Israel day 2026-07-15

function renderEditor(appt: Appointment | null = null) {
  const onClose = jest.fn();
  return render(<AppointmentEditorModal appt={appt} day={DAY} onClose={onClose} />).then((view) => ({
    ...view,
    onClose,
  }));
}

// Fills every field with valid input so only the field under test decides validity.
async function fillValid(view: Awaited<ReturnType<typeof renderEditor>>, over: Partial<Record<string, string>> = {}) {
  await fireEvent.press(view.getByLabelText(PICK_CLIENT));
  await fireEvent.changeText(view.getByLabelText('תאריך'), over.date ?? '15.07.2026');
  await fireEvent.changeText(view.getByLabelText('שעת התחלה'), over.time ?? '16:00');
  await fireEvent.changeText(view.getByLabelText('משך'), over.duration ?? '90');
  await fireEvent.changeText(view.getByLabelText('מחיר מוסכם'), over.price ?? '500');
  await fireEvent.changeText(view.getByLabelText('תיאור קעקוע'), over.description ?? 'דרקון על האמה');
}

beforeEach(() => {
  mockMutateAsync.mockReset();
  mockIsPending = false;
  mockQuotes = { data: [] };
});

describe('AppointmentEditorModal — structure (AC1, AC9)', () => {
  it('renders the create title, the required fields, and the footer', async () => {
    const view = await renderEditor(null);

    expect(view.getByText('תור חדש')).toBeTruthy();
    expect(view.getByLabelText('תאריך')).toBeTruthy();
    expect(view.getByLabelText('שעת התחלה')).toBeTruthy();
    expect(view.getByLabelText('משך')).toBeTruthy();
    expect(view.getByLabelText('מחיר מוסכם')).toBeTruthy();
    expect(view.getByLabelText('תיאור קעקוע')).toBeTruthy();
    expect(view.getByRole('button', { name: 'שמירת תור' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'ביטול' })).toBeTruthy();
    expect(view.getByLabelText('סגירה')).toBeTruthy();
  });

  it('renders the saved-quote row but surfaces no status / delete / notes controls', async () => {
    const view = await renderEditor(null);

    // The saved-quote row is now wired (book-from-quote); status / delete / notes stay out (cancel-postpone).
    expect(view.getByText(/הצעת מחיר שמורה/)).toBeTruthy();
    expect(view.queryByLabelText('הערות')).toBeNull();
    expect(view.queryByText(/מחיקת תור|בוטל/)).toBeNull();
  });

  it('prefills the date from the selected day in create mode (AC2)', async () => {
    const view = await renderEditor(null);

    expect(view.getByLabelText('תאריך').props.value).toBeTruthy();
  });
});

describe('AppointmentEditorModal — save gating (AC8)', () => {
  it('disables save until the required fields are valid', async () => {
    const view = await renderEditor(null);

    expect(view.getByRole('button', { name: 'שמירת תור' })).toBeDisabled();

    await fillValid(view);

    expect(view.getByRole('button', { name: 'שמירת תור' })).toBeEnabled();
  });

  it('a valid submit calls the save hook with the composed, serialized input (AC5, AC6, AC7)', async () => {
    mockMutateAsync.mockResolvedValue({} as Appointment);
    const view = await renderEditor(null);

    await fillValid(view);
    await fireEvent.press(view.getByRole('button', { name: 'שמירת תור' }));

    expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: expect.any(String),
        input: expect.objectContaining({
          clientId: STUB_CLIENT.id,
          quoteId: null,
          durationMinutes: 90,
          agreedPriceAgorot: 50000,
          description: 'דרקון על האמה',
          startAt: expect.stringMatching(/^2026-07-15T/),
        }),
      }),
    );
  });

  it('cancel discards without calling the API (AC8)', async () => {
    const view = await renderEditor(null);
    await fillValid(view);

    await fireEvent.press(view.getByRole('button', { name: 'ביטול' }));

    expect(view.onClose).toHaveBeenCalledTimes(1);
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });
});

describe('AppointmentEditorModal — inline validation (AC5, AC6)', () => {
  it('blocks an unparseable date with an inline error and never saves', async () => {
    const view = await renderEditor(null);
    await fillValid(view, { date: '99.99.9999' });

    await fireEvent.press(view.getByRole('button', { name: 'שמירת תור' }));

    expect(view.getByText(EDITOR_ERRORS.date)).toBeTruthy();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it('blocks a description longer than 200 characters with an inline error', async () => {
    const view = await renderEditor(null);
    await fillValid(view, { description: 'א'.repeat(201) });

    await fireEvent.press(view.getByRole('button', { name: 'שמירת תור' }));

    expect(view.getByText(EDITOR_ERRORS.description)).toBeTruthy();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });
});

describe('AppointmentEditorModal — book from a saved quote (AC3, AC4)', () => {
  // Picks the stub client, opens the quote picker, and selects QUOTE.
  async function pickQuote(view: Awaited<ReturnType<typeof renderEditor>>) {
    await fireEvent.press(view.getByLabelText(PICK_CLIENT));
    await fireEvent.press(view.getByLabelText(QUOTE_PICKER.open));
    await fireEvent.press(view.getByLabelText(QUOTE.title));
  }

  it('pre-fills description, duration and price from the chosen quote (AC3)', async () => {
    mockQuotes = { data: [QUOTE] };
    const view = await renderEditor(null);

    await pickQuote(view);

    expect(view.getByLabelText('תיאור קעקוע').props.value).toBe('ורד עם גבעול + דובדבנים');
    expect(view.getByLabelText('משך').props.value).toBe('120');
    expect(view.getByLabelText('מחיר מוסכם').props.value).toBe('1000');
  });

  it('saves the edited values with the linked quoteId (AC4)', async () => {
    mockQuotes = { data: [QUOTE] };
    mockMutateAsync.mockResolvedValue({} as Appointment);
    const view = await renderEditor(null);

    await pickQuote(view);
    // The pre-filled fields stay editable: override the price, then fill the still-empty date/time.
    await fireEvent.changeText(view.getByLabelText('מחיר מוסכם'), '1200');
    await fireEvent.changeText(view.getByLabelText('תאריך'), '15.07.2026');
    await fireEvent.changeText(view.getByLabelText('שעת התחלה'), '16:00');
    await fireEvent.press(view.getByRole('button', { name: 'שמירת תור' }));

    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          quoteId: 'quote-77',
          agreedPriceAgorot: 120000,
          description: 'ורד עם גבעול + דובדבנים',
          durationMinutes: 120,
        }),
      }),
    );
  });

  it('opens pre-filled from the external entry point (prefillQuote + prefillClient) (AC6)', async () => {
    mockMutateAsync.mockResolvedValue({} as Appointment);
    const onClose = jest.fn();
    const view = await render(
      <AppointmentEditorModal
        appt={null}
        day={DAY}
        prefillQuote={QUOTE}
        prefillClient={{ id: 'client-stub', name: 'מאיה לוי', version: 1 } as unknown as Client}
        onClose={onClose}
      />,
    );

    // Client preselected and fields pre-filled from the quote, without touching the client search.
    expect(view.getByText('מאיה לוי')).toBeTruthy();
    expect(view.getByLabelText('תיאור קעקוע').props.value).toBe('ורד עם גבעול + דובדבנים');
    expect(view.getByLabelText('משך').props.value).toBe('120');

    await fireEvent.changeText(view.getByLabelText('תאריך'), '15.07.2026');
    await fireEvent.changeText(view.getByLabelText('שעת התחלה'), '16:00');
    await fireEvent.press(view.getByRole('button', { name: 'שמירת תור' }));

    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ input: expect.objectContaining({ quoteId: 'quote-77', clientId: 'client-stub' }) }),
    );
  });

  it('clears the link back to a walk-in (quoteId null) while keeping the entered fields (AC5)', async () => {
    mockQuotes = { data: [QUOTE] };
    mockMutateAsync.mockResolvedValue({} as Appointment);
    const view = await renderEditor(null);

    await pickQuote(view);
    await fireEvent.press(view.getByLabelText(QUOTE_PICKER.clear));
    await fireEvent.changeText(view.getByLabelText('תאריך'), '15.07.2026');
    await fireEvent.changeText(view.getByLabelText('שעת התחלה'), '16:00');
    await fireEvent.press(view.getByRole('button', { name: 'שמירת תור' }));

    // Fields kept their quote-filled values; the link is gone.
    expect(view.getByLabelText('תיאור קעקוע').props.value).toBe('ורד עם גבעול + דובדבנים');
    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ input: expect.objectContaining({ quoteId: null }) }),
    );
  });

  it('books the same quote as several appointments — same quoteId, a fresh appointment id each open (AC7)', async () => {
    mockMutateAsync.mockResolvedValue({} as Appointment);

    // Books one quote from a fresh editor (an "open"); each open mints its own appointment id.
    async function bookOnce() {
      const view = await render(
        <AppointmentEditorModal
          appt={null}
          day={DAY}
          prefillQuote={QUOTE}
          prefillClient={{ id: 'client-stub', name: 'מאיה לוי', version: 1 } as unknown as Client}
          onClose={jest.fn()}
        />,
      );
      await fireEvent.changeText(view.getByLabelText('תאריך'), '15.07.2026');
      await fireEvent.changeText(view.getByLabelText('שעת התחלה'), '16:00');
      await fireEvent.press(view.getByRole('button', { name: 'שמירת תור' }));
    }

    // Two independent opens from the one quote (mirrors booking it again from the client card).
    await bookOnce();
    await bookOnce();

    expect(mockMutateAsync).toHaveBeenCalledTimes(2);
    const [first, second] = mockMutateAsync.mock.calls.map(([arg]) => arg as { id: string; input: { quoteId: string } });
    // Both appointments link the same quote; each is a distinct appointment (its own minted id).
    expect(first.input.quoteId).toBe('quote-77');
    expect(second.input.quoteId).toBe('quote-77');
    expect(first.id).not.toBe(second.id);
    // The quote object itself is never written — only its id travels on the payload.
    expect(QUOTE.finalPriceAgorot).toBe(100000);
  });
});
