// covers AC2 (create-mode date prefilled), AC4 (client via picker, required), AC5 (invalid date blocked
// with inline error, never saved), AC6 (description required ≤200), AC8 (save disabled until valid; cancel
// discards without calling the API), AC9 (no quote/status/delete/notes controls); tasks T4 (these failing
// tests) + T9/T10 (the modal + submit wiring that make them pass).
//
// The repo's first component test. useTheme reads useColorScheme with no provider, so the modal renders
// standalone; the client picker and the save hook are mocked at the module edge. EDITOR_ERRORS is imported
// from the modal so the inline-error assertions track the real copy instead of pinning literals here.
import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';

import type { Appointment } from '@/api/appointments';

import { AppointmentEditorModal, EDITOR_ERRORS } from './AppointmentEditorModal';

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

  it('omits the saved-quote row and surfaces no status / delete / notes controls', async () => {
    const view = await renderEditor(null);

    expect(view.queryByText(/הצעת מחיר שמורה/)).toBeNull();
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
