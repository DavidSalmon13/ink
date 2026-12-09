// covers api-conventions AC10, T11 — typed GET/PUT /settings helpers.
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { ApiError, createApiClient } from '@/api/client';
import { getSettings, saveSettings, type Settings, type SettingsInput } from '@/api/settings';

const BASE = 'http://api.test';
const mockFetch = jest.fn<(input: string, init?: RequestInit) => Promise<Response>>();

beforeEach(() => {
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});

const api = () => createApiClient({ baseUrl: BASE, getToken: async () => 'tok', onUnauthorized: () => {} });

function response(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

const settings: Settings = {
  id: '6f1c2c1e-0000-4000-8000-000000000001',
  version: 2,
  createdAt: '2026-11-17T10:00:00Z',
  updatedAt: '2026-11-17T11:00:00Z',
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
  calibrationPoints: [{ label: 'rose', minutes: 60 }],
  autoLockSeconds: 0,
  timezone: 'Asia/Jerusalem',
};

describe('getSettings', () => {
  it('GETs /settings and returns the record', async () => {
    mockFetch.mockResolvedValue(response(200, settings));
    await expect(getSettings(api())).resolves.toEqual(settings);
    expect(mockFetch.mock.calls[0][0]).toBe(`${BASE}/settings`);
    expect(mockFetch.mock.calls[0][1]?.method).toBe('GET');
  });
});

describe('saveSettings', () => {
  it('PUTs the editable fields with the expected version and returns the saved record', async () => {
    const { id, createdAt, updatedAt, ...input } = settings;
    void id;
    void createdAt;
    void updatedAt;
    const changed: SettingsInput = { ...input, minimumPriceAgorot: 40000 };
    mockFetch.mockResolvedValue(response(200, { ...settings, ...changed, version: 3 }));

    const saved = await saveSettings(api(), changed);

    expect(saved.version).toBe(3);
    expect(saved.minimumPriceAgorot).toBe(40000);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(`${BASE}/settings`);
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(String(init?.body))).toEqual(changed);
  });

  it('surfaces a version conflict with the current record in details', async () => {
    const { id, createdAt, updatedAt, ...input } = settings;
    void id;
    void createdAt;
    void updatedAt;
    mockFetch.mockResolvedValue(
      response(409, { error: { code: 'version_conflict', message: 'x', details: { current: settings } } }),
    );

    const error = await saveSettings(api(), input).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('version_conflict');
    expect((error as ApiError).details?.current).toEqual(settings);
  });
});
