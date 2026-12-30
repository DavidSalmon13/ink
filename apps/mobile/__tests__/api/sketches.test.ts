// covers sketch-api AC9 — typed /sketches helpers (save/get/list/delete, query building, ApiError surfacing).
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { ApiError, createApiClient } from '@/api/client';
import { deleteSketch, getSketch, listSketches, saveSketch, type Sketch } from '@/api/sketches';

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

const ID = '6f1c2c1e-0000-4000-8000-0000000000d1';
const rose: Sketch = {
  id: ID,
  version: 1,
  createdAt: '2026-12-30T10:00:00Z',
  updatedAt: '2026-12-30T11:00:00Z',
  title: 'ורד עם גבעול',
  imageAttachmentId: null,
  status: 'available',
  reservedForClientId: null,
  tags: 'פרחים',
  notes: null,
};

describe('listSketches', () => {
  it('GETs /sketches without a query', async () => {
    mockFetch.mockResolvedValue(response(200, [rose]));
    await expect(listSketches(api())).resolves.toEqual([rose]);
    expect(mockFetch.mock.calls[0][0]).toBe(`${BASE}/sketches`);
    expect(mockFetch.mock.calls[0][1]?.method).toBe('GET');
  });

  it('sends status and an encoded q', async () => {
    mockFetch.mockResolvedValue(response(200, []));
    await listSketches(api(), { status: 'reserved', q: 'ורד כחול' });
    const url = new URL(mockFetch.mock.calls[0][0]);
    expect(url.pathname).toBe('/sketches');
    expect(url.searchParams.get('status')).toBe('reserved');
    expect(url.searchParams.get('q')).toBe('ורד כחול');
  });

  it('omits an empty query object', async () => {
    mockFetch.mockResolvedValue(response(200, []));
    await listSketches(api(), {});
    expect(mockFetch.mock.calls[0][0]).toBe(`${BASE}/sketches`);
  });
});

describe('getSketch', () => {
  it('GETs /sketches/{id}', async () => {
    mockFetch.mockResolvedValue(response(200, rose));
    await expect(getSketch(api(), ID)).resolves.toEqual(rose);
    expect(mockFetch.mock.calls[0][0]).toBe(`${BASE}/sketches/${ID}`);
  });
});

describe('saveSketch', () => {
  it('creates without a version', async () => {
    mockFetch.mockResolvedValue(response(200, { ...rose, version: 0 }));
    await saveSketch(api(), ID, { title: 'ורד עם גבעול', status: 'available' });
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(`${BASE}/sketches/${ID}`);
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(String(init?.body))).toEqual({ title: 'ורד עם גבעול', status: 'available' });
  });

  it('sends the last-seen version and a reservation when editing', async () => {
    mockFetch.mockResolvedValue(response(200, { ...rose, status: 'reserved', version: 2 }));
    await saveSketch(api(), ID, {
      title: 'ורד עם גבעול',
      status: 'reserved',
      reservedForClientId: 'c-1',
      version: 1,
    });
    expect(JSON.parse(String(mockFetch.mock.calls[0][1]?.body))).toEqual({
      title: 'ורד עם גבעול',
      status: 'reserved',
      reservedForClientId: 'c-1',
      version: 1,
    });
  });

  it('surfaces a validation_failed as ApiError with details.fields', async () => {
    mockFetch.mockResolvedValue(
      response(400, {
        error: {
          code: 'validation_failed',
          message: 'Some fields are invalid',
          details: { fields: { reservedForClientId: 'is required when the sketch is reserved' } },
        },
      }),
    );
    const err = await saveSketch(api(), ID, { title: 'x', status: 'reserved' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('validation_failed');
    expect((err as ApiError).details?.fields).toHaveProperty('reservedForClientId');
  });
});

describe('deleteSketch', () => {
  it('DELETEs /sketches/{id} and resolves on 204', async () => {
    mockFetch.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(deleteSketch(api(), ID)).resolves.toBeUndefined();
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(`${BASE}/sketches/${ID}`);
    expect(init?.method).toBe('DELETE');
  });
});
