// covers calendar-view AC1–AC8, T6 — the יומן tab: iPhone day timeline and iPad week grid, read-only.
// "now" is pinned to Sun 15 Nov 2026, 12:00 Israel (UTC+2 in November) so the now-line and "today" are
// deterministic; appointments are placed in that Sunday-start week (15–21 Nov).
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import type { ReactNode } from 'react';
import { Dimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Appointment } from '@/api/appointments';
import type { Client } from '@/api/clients';
import { ToastProvider } from '@/ui';

jest.mock('@/auth/AuthProvider', () => {
  const { createApiClient: create } = jest.requireActual<typeof import('@/api/client')>('@/api/client');
  const client = create({ baseUrl: 'http://api.test', getToken: async () => 'tok', onUnauthorized: () => {} });
  return {
    useApiClient: () => client,
    useAuth: () => ({ status: 'signedIn', signIn: jest.fn(), signOut: jest.fn(), sessionExpired: jest.fn() }),
  };
});

// Refetch-on-focus needs a navigator; the screen's own fetch is what these tests exercise. The tab also reads
// a `quoteId` param and clears it on blur (book-from-quote) — stub both so the tab renders with no booking.
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('expo-router'),
  useFocusEffect: () => {},
  useLocalSearchParams: () => ({}),
  useNavigation: () => ({ addListener: () => () => {}, setParams: () => {} }),
}));

import CalendarTab from '../app/(tabs)/calendar';

/** Sun 15 Nov 2026, 12:00 Israel (UTC+2). */
const NOW = new Date('2026-11-15T10:00:00Z');

const mockFetch = jest.fn<(input: string, init?: RequestInit) => Promise<Response>>();

function response(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function client(over: Partial<Client>): Client {
  return {
    id: '6f1c2c1e-0000-4000-8000-000000000001',
    version: 0,
    createdAt: '2026-11-18T10:00:00Z',
    updatedAt: '2026-11-18T10:00:00Z',
    name: '',
    phone: null,
    email: null,
    instagram: null,
    notes: null,
    tattooCount: 0,
    marketingConsent: 'none',
    consentUpdatedAt: null,
    ...over,
  };
}

const noa = client({ id: '6f1c2c1e-0000-4000-8000-0000000000c2', name: 'נועה ברק' });
const tamar = client({ id: '6f1c2c1e-0000-4000-8000-0000000000c4', name: 'תמר אדלר' });

function appointment(over: Partial<Appointment>): Appointment {
  return {
    id: '7a2c0000-0000-4000-8000-000000000000',
    version: 0,
    createdAt: '2026-11-10T10:00:00Z',
    updatedAt: '2026-11-10T10:00:00Z',
    clientId: noa.id,
    quoteId: null,
    startAt: '2026-11-15T09:00:00Z',
    durationMinutes: 60,
    agreedPriceAgorot: 50000,
    description: '',
    status: 'scheduled',
    notes: null,
    passed: false,
    ...over,
  };
}

// All on today (Sun 15 Nov): a named client, a cancelled one, and one whose client is missing from the roster.
const apptNoa = appointment({
  id: '7a2c0000-0000-4000-8000-0000000000a1',
  clientId: noa.id,
  startAt: '2026-11-15T09:00:00Z', // 11:00 Israel
  description: 'ורד עדין, אמה פנימית',
});
const apptCancelled = appointment({
  id: '7a2c0000-0000-4000-8000-0000000000a2',
  clientId: tamar.id,
  startAt: '2026-11-15T12:30:00Z', // 14:30 Israel
  durationMinutes: 45,
  description: 'דובדבנים קטנים, קרסול',
  status: 'cancelled',
});
const apptGhost = appointment({
  id: '7a2c0000-0000-4000-8000-0000000000a3',
  clientId: 'deleted-0000-4000-8000-000000000000', // not in the roster → neutral fallback
  startAt: '2026-11-15T14:00:00Z', // 16:00 Israel
  durationMinutes: 30,
  description: 'עין, עורף',
});

/** Routes GET /appointments?from&to to `range()` and GET /clients to `clients()`. */
function serve({
  range = () => response(200, [apptNoa, apptCancelled, apptGhost]),
  clients = () => response(200, [noa, tamar]),
}: {
  range?: () => Response | Promise<Response>;
  clients?: () => Response | Promise<Response>;
} = {}) {
  mockFetch.mockImplementation(async (input) => {
    const url = new URL(input);
    if (url.pathname === '/clients') return clients();
    if (url.pathname === '/appointments') return range();
    throw new Error(`unexpected request ${input}`);
  });
}

let queryClient: QueryClient;

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 54, left: 0, right: 0, bottom: 34 } }}
    >
      <QueryClientProvider client={queryClient}>
        <ToastProvider>{children}</ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function setWidth(width: number, height: number) {
  Dimensions.set({
    window: { width, height, scale: 2, fontScale: 1 },
    screen: { width, height, scale: 2, fontScale: 1 },
  });
}

beforeEach(() => {
  // Pin "now" without faking timers, so React Query and waitFor keep running on the real clock.
  jest.useFakeTimers({
    now: NOW,
    doNotFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'setImmediate',
      'clearImmediate',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'queueMicrotask',
      'nextTick',
      'performance',
      'hrtime',
    ],
  });
  setWidth(393, 852); // iPhone day view by default
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
});

afterEach(() => {
  queryClient.clear();
  jest.useRealTimers();
});

async function renderTab() {
  await render(<CalendarTab />, { wrapper: Providers });
}

// ---- iPhone day view (AC1, AC2) -----------------------------------------------------------------

describe('iPhone day view', () => {
  it('renders the month header and the selected day with its appointments, named from the roster', async () => {
    serve();
    await renderTab();

    expect(screen.getByRole('header', { name: 'נובמבר 2026' })).toBeOnTheScreen();
    expect(await screen.findByText('נועה ברק')).toBeOnTheScreen();
    expect(screen.getByText('ורד עדין, אמה פנימית')).toBeOnTheScreen();
  });

  it('shows the neutral fallback for an appointment whose client is missing from the roster (AC2)', async () => {
    serve();
    await renderTab();

    // Wait until the roster has resolved (נועה ברק named) before asserting the fallback for the ghost client.
    await screen.findByText('נועה ברק');
    expect(screen.getByText('לקוח/ה')).toBeOnTheScreen();
    expect(screen.getByText('עין, עורף')).toBeOnTheScreen();
  });

  it('shows a cancelled appointment struck-through and labelled in words, never by color alone (AC3)', async () => {
    serve();
    await renderTab();

    expect(await screen.findByText('בוטל — לא נכלל בהכנסות')).toBeOnTheScreen();
    expect(screen.getByText('תמר אדלר')).toHaveStyle({ textDecorationLine: 'line-through' });
  });

  it('never shows a price anywhere on the calendar (AC8)', async () => {
    serve();
    await renderTab();
    await screen.findByText('נועה ברק');

    expect(screen.queryByText(/₪/)).toBeNull();
    expect(screen.queryByText(/500/)).toBeNull();
  });
});

// ---- now-line (AC4) -----------------------------------------------------------------------------

describe('now-line', () => {
  it('marks the current time on today and disappears when another day is selected', async () => {
    serve();
    await renderTab();
    await screen.findByText('נועה ברק');

    expect(screen.getByLabelText(/^עכשיו/)).toBeOnTheScreen();

    // Select Monday 16 Nov (same week, not today) — the now-line must not show on another day.
    await fireEvent.press(screen.getByRole('radio', { name: 'ב׳ 16' }));
    await waitFor(() => expect(screen.queryByLabelText(/^עכשיו/)).toBeNull());
  });
});

// ---- states (AC5) -------------------------------------------------------------------------------

describe('day states', () => {
  it('shows the loading state while the appointments load', async () => {
    let resolve: (r: Response) => void = () => {};
    const pending = new Promise<Response>((r) => {
      resolve = r;
    });
    serve({ range: () => pending });
    await renderTab();

    expect(await screen.findByText('טוען…')).toBeOnTheScreen();

    // Resolve the request so no fetch is left dangling after the test.
    resolve(response(200, [apptNoa]));
    await screen.findByText('נועה ברק');
  });

  it('shows an error state whose "נסו שוב" refetches', async () => {
    let fail = true;
    serve({ range: () => (fail ? response(500, { error: { code: 'internal_error', message: 'x' } }) : response(200, [apptNoa])) });
    await renderTab();

    const retry = await screen.findByRole('button', { name: 'נסו שוב' });
    fail = false;
    await fireEvent.press(retry);

    expect(await screen.findByText('נועה ברק')).toBeOnTheScreen();
  });

  it('shows the empty state on a day with no appointments', async () => {
    serve();
    await renderTab();
    await screen.findByText('נועה ברק');

    // Tuesday 17 Nov has no appointments in this week.
    await fireEvent.press(screen.getByRole('radio', { name: 'ג׳ 17' }));

    expect(await screen.findByText('אין תורים ביום זה')).toBeOnTheScreen();
  });
});

// ---- inert controls (AC7) -----------------------------------------------------------------------

describe('inert controls', () => {
  it('renders "תור חדש" and the day/week toggle but neither changes the view', async () => {
    serve();
    await renderTab();
    await screen.findByText('נועה ברק');

    // Present per the mockup; pressing is a no-op here (wiring belongs to later specs).
    await fireEvent.press(screen.getByRole('button', { name: 'תור חדש' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'שבוע' }));

    // Still the day view: the day's appointments are unchanged.
    expect(screen.getByText('נועה ברק')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'נובמבר 2026' })).toBeOnTheScreen();
  });
});

// ---- iPad week view (AC1, AC3, AC4, AC6, AC7) ---------------------------------------------------

describe('iPad week view', () => {
  beforeEach(() => setWidth(1180, 820));

  it('renders the sidebar, the week grid with named appointments, and the now-line on today', async () => {
    serve();
    await renderTab();

    expect(screen.getByRole('header', { name: 'יומן' })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'תור חדש' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('נובמבר 2026')).toBeOnTheScreen(); // mini-month
    expect(screen.getByText('היום')).toBeOnTheScreen();
    expect(screen.getByText('חודש')).toBeOnTheScreen(); // the day/week/month toggle
    expect((await screen.findAllByText('נועה ברק')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText(/^עכשיו/)).toBeOnTheScreen();
  });

  it('moves the mini-month with the month arrows while the toggle stays inert', async () => {
    serve();
    await renderTab();
    await screen.findAllByText('נועה ברק');

    await fireEvent.press(screen.getByRole('button', { name: 'חודש הבא' }));
    expect(await screen.findByText('דצמבר 2026')).toBeOnTheScreen();

    // The week mode has a mockup; pressing an un-mocked mode does nothing.
    await fireEvent.press(screen.getByText('חודש'));
    expect((await screen.findAllByText('נועה ברק')).length).toBeGreaterThanOrEqual(1);
  });
});
