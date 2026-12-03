// covers AC7 (save goes through the upsert; success toast + detail seed + ['appointments'] invalidation;
// version_conflict / validation_failed / NetworkError map to Hebrew toasts while the mutation still rejects);
// tasks T3 (these failing tests) + T7 (the hook that makes them pass).
//
// The repo's first React-Query hook test: it fixes the wrapper/mock pattern (a fresh QueryClient behind
// QueryClientProvider, api/toast mocked at the module edge) that the editor-modal test reuses.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react-native';
import { describe, expect, it, jest, beforeEach } from '@jest/globals';
import type { ReactNode } from 'react';
import React from 'react';

import { ApiError, NetworkError } from '@/api/client';
import type { Appointment, AppointmentInput } from '@/api/appointments';

import {
  useSaveAppointment,
  appointmentDetailKey,
  SAVED_MESSAGE,
  CONFLICT_MESSAGE,
  OFFLINE_SAVE_MESSAGE,
  SAVE_FAILED_MESSAGE,
} from './useSaveAppointment';

const mockSaveAppointment = jest.fn<(...args: unknown[]) => Promise<Appointment>>();
const mockToastShow = jest.fn();

jest.mock('@/api/appointments', () => ({
  saveAppointment: (...args: unknown[]) => mockSaveAppointment(...args),
}));
jest.mock('@/auth/AuthProvider', () => ({ useApiClient: () => ({}) }));
jest.mock('@/ui', () => ({ useToast: () => ({ show: mockToastShow }) }));

const SAVED: Appointment = {
  id: 'appt-1',
  version: 3,
  createdAt: '2026-07-01T00:00:00.000Z',
  updatedAt: '2026-07-01T00:00:00.000Z',
  clientId: 'client-1',
  quoteId: null,
  startAt: '2026-07-15T11:30:00.000Z',
  durationMinutes: 90,
  agreedPriceAgorot: 50000,
  description: 'דרקון על האמה',
  status: 'scheduled',
  notes: null,
  passed: false,
};

const createInput: AppointmentInput = {
  clientId: 'client-1',
  quoteId: null,
  startAt: '2026-07-15T11:30:00.000Z',
  durationMinutes: 90,
  agreedPriceAgorot: 50000,
  description: 'דרקון על האמה',
};

const editInput: AppointmentInput = { ...createInput, version: 2 };

// renderHook is async in @testing-library/react-native 14 — it returns a Promise<RenderHookResult>.
async function renderSaveAppointment() {
  // gcTime: 0 so no cache-garbage-collection timer outlives the test (keeps Jest from warning about open handles).
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { gcTime: 0 } },
  });
  const setQueryData = jest.spyOn(queryClient, 'setQueryData');
  const invalidateQueries = jest.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = await renderHook(() => useSaveAppointment(), { wrapper });
  return { result, setQueryData, invalidateQueries };
}

beforeEach(() => {
  mockSaveAppointment.mockReset();
  mockToastShow.mockReset();
});

describe('useSaveAppointment — success (AC7)', () => {
  it('create: calls saveAppointment, toasts, seeds the detail cache and invalidates the list', async () => {
    mockSaveAppointment.mockResolvedValue(SAVED);
    const { result, setQueryData, invalidateQueries } = await renderSaveAppointment();

    await result.current.mutateAsync({ id: 'appt-1', input: createInput });

    expect(mockSaveAppointment).toHaveBeenCalledWith(expect.anything(), 'appt-1', createInput);
    expect(mockToastShow).toHaveBeenCalledWith(SAVED_MESSAGE);
    expect(setQueryData).toHaveBeenCalledWith(appointmentDetailKey(SAVED.id), SAVED);
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['appointments'] });
  });

  it('edit: passes the last-seen version through to saveAppointment unchanged', async () => {
    mockSaveAppointment.mockResolvedValue(SAVED);
    const { result } = await renderSaveAppointment();

    await result.current.mutateAsync({ id: 'appt-1', input: editInput });

    expect(mockSaveAppointment).toHaveBeenCalledWith(expect.anything(), 'appt-1', editInput);
  });
});

describe('useSaveAppointment — error mapping (AC7)', () => {
  it('version_conflict → conflict toast and the mutation rejects', async () => {
    mockSaveAppointment.mockRejectedValue(
      new ApiError(409, 'version_conflict', 'conflict', { current: SAVED }),
    );
    const { result } = await renderSaveAppointment();

    await expect(result.current.mutateAsync({ id: 'appt-1', input: editInput })).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(mockToastShow).toHaveBeenCalledWith(CONFLICT_MESSAGE, { kind: 'error' });
  });

  it('validation_failed → generic failed toast (the modal maps the fields inline)', async () => {
    mockSaveAppointment.mockRejectedValue(
      new ApiError(422, 'validation_failed', 'invalid', { fields: { startAt: 'required' } }),
    );
    const { result } = await renderSaveAppointment();

    await expect(
      result.current.mutateAsync({ id: 'appt-1', input: createInput }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(mockToastShow).toHaveBeenCalledWith(SAVE_FAILED_MESSAGE, { kind: 'error' });
  });

  it('NetworkError → offline toast and the mutation rejects', async () => {
    mockSaveAppointment.mockRejectedValue(new NetworkError());
    const { result } = await renderSaveAppointment();

    await expect(
      result.current.mutateAsync({ id: 'appt-1', input: createInput }),
    ).rejects.toBeInstanceOf(NetworkError);
    expect(mockToastShow).toHaveBeenCalledWith(OFFLINE_SAVE_MESSAGE, { kind: 'error' });
  });
});
