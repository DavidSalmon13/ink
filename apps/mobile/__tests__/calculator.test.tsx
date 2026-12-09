// covers calculator-preview AC4, AC5, AC6, T8 — the Calculator tab: item editors recompute live, the
// override and "similar" hint, the %/₪ discount and manual price, and the copy-to-clipboard text.
// The seeded Settings mirror fixtures/pricing-vectors.json so the numbers match the shared vectors.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Settings } from '@/api/settings';
import { formatMoney, ltrIsolate } from '@/theme';
import { ToastProvider } from '@/ui';

// The tab subscribes to its own tab press (to drop a reopened quote's param); outside a router, stub it.
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('expo-router'),
  useLocalSearchParams: () => ({}),
  useNavigation: () => ({ addListener: () => () => {}, isFocused: () => true, setParams: () => {} }),
  useRouter: () => ({ setParams: () => {}, push: () => {}, back: () => {} }),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));

jest.mock('@/auth/AuthProvider', () => {
  const { createApiClient: create } = jest.requireActual<typeof import('@/api/client')>('@/api/client');
  const client = create({ baseUrl: 'http://api.test', getToken: async () => 'tok', onUnauthorized: () => {} });
  return {
    useApiClient: () => client,
    useAuth: () => ({ status: 'signedIn', signIn: jest.fn(), signOut: jest.fn(), sessionExpired: jest.fn() }),
  };
});

import * as Clipboard from 'expo-clipboard';

import CalculatorTab from '../app/(tabs)/calculator';

/** The seeded Settings row (fixtures/pricing-vectors.json → settings) plus the non-pricing fields. */
const SETTINGS: Settings = {
  id: '6f1c2c1e-0000-4000-8000-0000000000f0',
  version: 0,
  createdAt: '2026-11-25T10:00:00Z',
  updatedAt: '2026-11-25T10:00:00Z',
  minimumPriceAgorot: 35000,
  minimumMinutes: 30,
  hourlyRateAgorot: 33000,
  designHourlyRateAgorot: 20000,
  needleOpeningCostAgorot: 7000,
  extraNeedleCostAgorot: 5000,
  estimateTables: {
    sizeBaseMinutes: { XS: 40, S: 55, M: 75, L: 110, XL: 160 },
    detail: { minimal: 0, medium: 20, detailed: 45, complex: 75 },
    shading: { none: 0, light: 15, full: 40 },
    placement: { easy: 0, medium: 15, hard: 30 },
    designFee: { ready_sketch: 0, custom_adaptation: 0, original_design: 10000 },
  },
  calibrationPoints: [
    { label: 'arm', minutes: 180 },
    { label: 'back', minutes: 180 },
    { label: 'cherry', minutes: 80 },
    { label: 'figure with book', minutes: 120 },
    { label: 'rose', minutes: 60 },
    { label: 'deer', minutes: 120 },
  ],
  autoLockSeconds: 120,
  timezone: 'Asia/Jerusalem',
};

const mockFetch = jest.fn<(input: string, init?: RequestInit) => Promise<Response>>();

function response(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

/** Money as the summary renders it (Num → formatMoney → isolated LTR run). */
const money = (agorot: number) => ltrIsolate(formatMoney(agorot));
/** A minutes value as a summary Num renders it ("<n> דק׳", isolated). */
const minutes = (n: number) => ltrIsolate(`${n} דק׳`);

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

beforeEach(() => {
  mockFetch.mockReset();
  mockFetch.mockImplementation(async (input, init) => {
    const url = new URL(input);
    if ((init?.method ?? 'GET') === 'GET' && url.pathname === '/settings') return response(200, SETTINGS);
    throw new Error(`unexpected request ${init?.method} ${input}`);
  });
  globalThis.fetch = mockFetch as unknown as typeof fetch;
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  (Clipboard.setStringAsync as jest.Mock).mockClear();
});

afterEach(() => {
  queryClient.clear();
});

/** Renders the tab and waits for the seeded settings to load (the first estimate field appears). */
async function renderCalculator() {
  await render(<CalculatorTab />, { wrapper: Providers });
  return screen.findByLabelText('זמן משוער');
}

// ---- AC4: live recompute + override + hint -------------------------------------------------------

describe('item editor', () => {
  it('prefills the estimate and recomputes it live when a control changes', async () => {
    // M · minimal · none · forearm → 75 + 0 + 0 + 0 = 75; summary visit = 75 דק׳.
    const field = await renderCalculator();
    expect(field).toHaveDisplayValue('75');
    expect(screen.getByText(minutes(75))).toBeOnTheScreen();

    // Detail → מורכב מאוד (complex, +75): 75 + 75 = 150.
    await fireEvent.press(screen.getByRole('radio', { name: 'מורכב מאוד' }));
    expect(screen.getByLabelText('זמן משוער')).toHaveDisplayValue('150');
    expect(screen.getByText(minutes(150))).toBeOnTheScreen();
  });

  it('shows the "similar" hint from the pre-override estimate, and the override drives the visit time', async () => {
    const field = await renderCalculator();
    // Estimate 75 → nearest calibration point is cherry (80).
    expect(screen.getByText('דומה: דובדבן ≈ 80 דק׳')).toBeOnTheScreen();

    await fireEvent.changeText(field, '90');
    // The visit minutes follow the override…
    expect(screen.getByText(minutes(90))).toBeOnTheScreen();
    // …but the hint still reflects the estimate (75), not the override.
    expect(screen.getByText('דומה: דובדבן ≈ 80 דק׳')).toBeOnTheScreen();
  });

  it('adds and removes tattoo cards with "קעקוע נוסף"', async () => {
    await renderCalculator();
    expect(screen.queryByLabelText('תיאור קעקוע 2')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'קעקוע נוסף' }));
    expect(screen.getByLabelText('תיאור קעקוע 2')).toBeOnTheScreen();

    // With two items each card offers a remove button; removing the second leaves one.
    await fireEvent.press(screen.getAllByLabelText('הסרת הקעקוע')[1]);
    expect(screen.queryByLabelText('תיאור קעקוע 2')).not.toBeOnTheScreen();
  });
});

// ---- AC5: options + summary ---------------------------------------------------------------------

describe('options and summary', () => {
  it('applies an amount (₪) discount to the whole visit', async () => {
    await renderCalculator();
    // base for the default item = 35,000 + (75 − 30) × 550 = 59,750 agorot (597.50 ₪).
    await fireEvent.press(screen.getByRole('radio', { name: '₪' }));
    await fireEvent.changeText(screen.getByLabelText('סכום הנחה'), '95');

    expect(screen.getByText(money(-9500))).toBeOnTheScreen(); // −95 ₪ discount row
    // 59,750 − 9,500 = 50,250 → rounded up to the next 50 ₪ = 55,000 (550 ₪) total.
    expect(screen.getByText(money(55000))).toBeOnTheScreen();
  });

  it('applies a percent (%) discount', async () => {
    await renderCalculator();
    // 10% of 59,750 = 5,975 → 53,775 → rounded up to the next 50 ₪ = 55,000 (550 ₪).
    await fireEvent.changeText(screen.getByLabelText('סכום הנחה'), '10');
    expect(screen.getByText(money(55000))).toBeOnTheScreen();
  });

  it('lets a manual price override the computed total', async () => {
    await renderCalculator();
    await fireEvent.changeText(screen.getByLabelText('מחיר ידני'), '300');
    expect(screen.getByText(money(30000))).toBeOnTheScreen(); // 300 ₪ total
  });
});

// ---- AC6: copy, no client -----------------------------------------------------------------------

describe('copy quote', () => {
  it('copies just the total price and shows the toast; saving is disabled with no client', async () => {
    const field = await renderCalculator();

    await fireEvent.changeText(screen.getByLabelText('תיאור קעקוע 1'), 'ורד');
    await fireEvent.press(screen.getByRole('radio', { name: 'עדינות' })); // shading light (+15) → estimate 90
    expect(field).toHaveDisplayValue('90');

    await fireEvent.press(screen.getByRole('button', { name: 'העתקת הצעה' }));

    // base(90) = 35,000 + 60 × 550 = 68,000 → rounded up to 70,000 (700 ₪, whole shekels show no decimals).
    // Only the total is copied — the itemized detail was dropped as excessive (Aya, 2026-12-09).
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('סה״כ: 700 ₪');
    expect(await screen.findByText('ההצעה הועתקה')).toBeOnTheScreen();
    // save-quote adds the "שמירת הצעה" button; copying still works with no client, and saving stays disabled.
    expect(screen.getByRole('button', { name: 'שמירת הצעה' })).toBeDisabled();
  });
});

// ---- Aya feedback 2026-12-01: hard placement, clear-override, reset-all (AC4, AC8) --------------

describe('Aya feedback', () => {
  it('raises the estimate and the price when a hard-tier placement is chosen (AC4)', async () => {
    const field = await renderCalculator();
    // Default M · minimal · none · forearm (easy tier): estimate 75, base 597.50 → total 600 ₪.
    expect(field).toHaveDisplayValue('75');
    expect(screen.getAllByText(money(60000)).length).toBeGreaterThan(0);

    // צלעות (ribs) is a hard-tier chip (+30 min): 75 + 30 = 105 → base 762.50 → total 800 ₪.
    await fireEvent.press(screen.getByRole('togglebutton', { name: 'צלעות' }));
    expect(screen.getByLabelText('זמן משוער')).toHaveDisplayValue('105');
    expect(screen.getAllByText(money(80000)).length).toBeGreaterThan(0);
    // The cheaper easy-tier total is gone — the hard placement moved the number up.
    expect(screen.queryByText(money(60000))).not.toBeOnTheScreen();
  });

  it('"חזרה לאומדן" clears a manual minutes override back to the estimate (AC4)', async () => {
    const field = await renderCalculator();
    expect(field).toHaveDisplayValue('75');
    // The affordance only appears once the minutes are overridden.
    expect(screen.queryByLabelText('חזרה לאומדן')).not.toBeOnTheScreen();

    await fireEvent.changeText(field, '90');
    expect(screen.getByLabelText('זמן משוער')).toHaveDisplayValue('90');
    expect(screen.getByText(minutes(90))).toBeOnTheScreen(); // the visit follows the override

    await fireEvent.press(screen.getByLabelText('חזרה לאומדן'));
    // Reverted: the field shows the estimate again, the affordance is gone, the visit follows the estimate.
    expect(screen.getByLabelText('זמן משוער')).toHaveDisplayValue('75');
    expect(screen.queryByLabelText('חזרה לאומדן')).not.toBeOnTheScreen();
    expect(screen.getByText(minutes(75))).toBeOnTheScreen();
  });

  it('a manual minutes override is dropped when a pricing parameter changes, so the time follows the new estimate (AC4)', async () => {
    const field = await renderCalculator();
    // M · minimal · none · forearm → estimate 75.
    expect(field).toHaveDisplayValue('75');

    // Aya types a manual time; the visit follows it and the "חזרה לאומדן" affordance appears.
    await fireEvent.changeText(field, '90');
    expect(screen.getByLabelText('זמן משוער')).toHaveDisplayValue('90');
    expect(screen.getByLabelText('חזרה לאומדן')).toBeOnTheScreen();

    // Then she changes the size to L — the override is dropped and the time snaps to the new estimate
    // (L · minimal · none · forearm → 110), not stuck at the hand-typed 90.
    await fireEvent.press(screen.getByRole('radio', { name: 'L 12–20' }));
    expect(screen.getByLabelText('זמן משוער')).toHaveDisplayValue('110');
    expect(screen.getByText(minutes(110))).toBeOnTheScreen();
    expect(screen.queryByLabelText('חזרה לאומדן')).not.toBeOnTheScreen();
  });

  it('"reset all" clears items and options back to a fresh single item after confirmation (AC8)', async () => {
    const field = await renderCalculator();

    // Dirty the calculator: override the first item, add a second tattoo, add a discount.
    await fireEvent.changeText(field, '120');
    await fireEvent.press(screen.getByRole('button', { name: 'קעקוע נוסף' }));
    await fireEvent.changeText(screen.getByLabelText('סכום הנחה'), '10');
    expect(screen.getByLabelText('תיאור קעקוע 2')).toBeOnTheScreen();
    expect(screen.getAllByLabelText('זמן משוער')[0]).toHaveDisplayValue('120');

    // The reset is destructive, so it asks to confirm before clearing.
    await fireEvent.press(screen.getByRole('button', { name: 'איפוס המחשבון' }));
    expect(screen.getByText('לאפס את המחשבון?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'איפוס' }));

    // Back to defaults: one item, estimate 75, no discount, total 600 ₪, with the confirmation toast.
    expect(screen.queryByLabelText('תיאור קעקוע 2')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('זמן משוער')).toHaveDisplayValue('75');
    expect(screen.getByLabelText('סכום הנחה')).toHaveDisplayValue('');
    expect(screen.getAllByText(money(60000)).length).toBeGreaterThan(0);
    expect(await screen.findByText('המחשבון אופס')).toBeOnTheScreen();
  });
});
