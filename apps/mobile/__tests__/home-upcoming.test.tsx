// covers home-upcoming AC1–AC4 — the Home "התורים הקרובים" section. The pure `selectUpcoming` selector
// (filter scheduled & !passed, sort soonest-first, cap to 3) is tested directly; the `UpcomingAppointments`
// render (rows with name + description, the on-device name join + fallback, and the empty state) is tested with
// the two data hooks mocked, so the view is asserted deterministically without the query/act timing.
import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Appointment } from '@/api/appointments';
// Import from the leaf modules, not the '@/features/home' barrel: the barrel pulls in both the component and
// the mocked hook module, which under `requireActual` forms an import cycle that leaves the component undefined.
// (`jest.mock` below is hoisted above these imports, so the hook is still mocked.)
import { selectUpcoming } from '@/features/home/useUpcomingAppointments';
import { UpcomingAppointments } from '@/features/home/UpcomingAppointments';

// Mock only the data hooks; keep the real `selectUpcoming`.
const mockUseUpcoming = jest.fn<() => { data?: Appointment[] }>();
const mockUseClientNames = jest.fn<() => { data?: Map<string, string> }>();
jest.mock('@/features/home/useUpcomingAppointments', () => {
  const actual = jest.requireActual<typeof import('@/features/home/useUpcomingAppointments')>(
    '@/features/home/useUpcomingAppointments',
  );
  return { ...actual, useUpcomingAppointments: () => mockUseUpcoming() };
});
jest.mock('@/features/calendar/useCalendar', () => ({ useClientNames: () => mockUseClientNames() }));

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

const CLIENT_A = '11111111-1111-4111-8111-111111111111';
const CLIENT_B = '22222222-2222-4222-8222-222222222222';

function appointment(over: Partial<Appointment>): Appointment {
  return {
    id: 'a-0',
    version: 0,
    createdAt: '2026-12-31T08:00:00Z',
    updatedAt: '2026-12-31T08:00:00Z',
    clientId: CLIENT_A,
    quoteId: null,
    startAt: '2027-01-02T09:00:00Z',
    durationMinutes: 60,
    agreedPriceAgorot: 0,
    description: 'ורד עדין, אמה',
    status: 'scheduled',
    notes: null,
    passed: false,
    ...over,
  };
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 54, left: 0, right: 0, bottom: 34 } }}
    >
      {children}
    </SafeAreaProvider>
  );
}

describe('selectUpcoming', () => {
  it('keeps only scheduled, not-passed appointments, soonest first, capped to 3', () => {
    const rows = [
      appointment({ id: 'late', startAt: '2027-01-05T09:00:00Z' }),
      appointment({ id: 'passed', startAt: '2027-01-02T09:00:00Z', passed: true }),
      appointment({ id: 'cancelled', startAt: '2027-01-02T10:00:00Z', status: 'cancelled' }),
      appointment({ id: 'soon', startAt: '2027-01-02T11:00:00Z' }),
      appointment({ id: 'mid', startAt: '2027-01-03T09:00:00Z' }),
      appointment({ id: 'fourth', startAt: '2027-01-06T09:00:00Z' }),
    ];

    expect(selectUpcoming(rows).map((a) => a.id)).toEqual(['soon', 'mid', 'late']);
  });

  it('returns an empty list when nothing is upcoming', () => {
    const rows = [
      appointment({ id: 'p', passed: true }),
      appointment({ id: 'c', status: 'cancelled' }),
    ];
    expect(selectUpcoming(rows)).toEqual([]);
  });
});

describe('UpcomingAppointments', () => {
  it('renders a row per upcoming appointment with the client name and description', async () => {
    mockUseUpcoming.mockReturnValue({
      data: [
        appointment({ id: 'a1', clientId: CLIENT_A, description: 'ורד, אמה' }),
        appointment({ id: 'a2', clientId: CLIENT_B, description: 'דובדבנים, קרסול' }),
      ],
    });
    mockUseClientNames.mockReturnValue({ data: new Map([[CLIENT_A, 'נועה ברק'], [CLIENT_B, 'תמר אדלר']]) });

    await render(<UpcomingAppointments />, { wrapper: Providers });

    expect(screen.getByText('נועה ברק')).toBeTruthy();
    expect(screen.getByText('תמר אדלר')).toBeTruthy();
    expect(screen.getByText('ורד, אמה')).toBeTruthy();
    expect(screen.getByText('דובדבנים, קרסול')).toBeTruthy();
  });

  it('falls back to a neutral name when the client is not in the roster', async () => {
    mockUseUpcoming.mockReturnValue({ data: [appointment({ id: 'a1', clientId: CLIENT_A, description: 'עוגן' })] });
    mockUseClientNames.mockReturnValue({ data: new Map() });

    await render(<UpcomingAppointments />, { wrapper: Providers });

    expect(screen.getByText('עוגן')).toBeTruthy();
    expect(screen.getByText('לקוח')).toBeTruthy();
  });

  it('shows the empty state when nothing is upcoming', async () => {
    mockUseUpcoming.mockReturnValue({ data: [] });
    mockUseClientNames.mockReturnValue({ data: new Map() });

    await render(<UpcomingAppointments />, { wrapper: Providers });

    expect(screen.getByText('אין תורים קרובים')).toBeTruthy();
    expect(screen.getByText('תור חדש')).toBeTruthy();
  });
});
