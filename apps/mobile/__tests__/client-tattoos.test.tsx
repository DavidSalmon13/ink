// covers tattoos-tab AC1–AC6, AC8, T10 — the client-card Tattoos tab: loading / error(retry) / empty /
// populated list states and newest-first order, the done status vs the photo-upload affordance, the
// add-manual-tattoo form (disabled-until-valid, local + server validation, success appends to the list),
// delete-with-confirm for a manual tattoo (and no delete on an appointment-linked one), and the photo
// attach flow. Mirrors client-quotes.test.tsx's harness (QueryClient + ToastProvider + SafeAreaProvider,
// a mocked useApiClient, and a mockFetch over /tattoos + /attachments).
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Tattoo } from '@/api/tattoos';
import { ToastProvider } from '@/ui';

jest.mock('@/auth/AuthProvider', () => {
  const { createApiClient: create } = jest.requireActual<typeof import('@/api/client')>('@/api/client');
  const client = create({ baseUrl: 'http://api.test', getToken: async () => 'tok', onUnauthorized: () => {} });
  return {
    useApiClient: () => client,
    useAuth: () => ({ status: 'signedIn', signIn: jest.fn(), signOut: jest.fn(), sessionExpired: jest.fn() }),
  };
});

jest.mock('expo-crypto', () => ({ randomUUID: () => '6f1c2c1e-0000-4000-8000-0000000000aa' }));

// The picker is driven by the OS; stub it so the photo flow can be exercised with a fixed picked image.
const mockPick = jest.fn<() => Promise<unknown>>();
jest.mock('@/features/tattoos/pickTattooPhoto', () => ({ pickTattooPhoto: () => mockPick() }));

import { ClientTattoos } from '@/features/tattoos/ClientTattoos';

const CLIENT_ID = '11111111-1111-4111-8111-111111111111';

/** One tattoo as GET /tattoos returns it; `done` is the server's computed flag. */
function tattoo(over: Partial<Tattoo>): Tattoo {
  return {
    id: 't-0',
    version: 0,
    createdAt: '2026-10-09T12:00:00Z',
    updatedAt: '2026-10-09T12:00:00Z',
    clientId: CLIENT_ID,
    appointmentId: null,
    quoteItemId: null,
    sketchId: null,
    description: 'קעקוע',
    bodyPlacement: null,
    actualMinutes: null,
    photoAttachmentId: null,
    completedAt: null,
    done: false,
    ...over,
  };
}

// A manual tattoo with a photo (shows the done status row) and one without (shows the upload affordance).
const WITH_PHOTO = tattoo({
  id: 't-photo',
  description: 'נחש בקו דק',
  bodyPlacement: 'אמה חיצונית',
  actualMinutes: 75,
  completedAt: '2026-03-12T12:00:00Z',
  photoAttachmentId: 'att-1',
  done: true,
});
const NO_PHOTO = tattoo({
  id: 't-nophoto',
  description: 'פרפר קטן',
  completedAt: '2026-10-09T12:00:00Z',
  done: true,
});
// An appointment-linked tattoo: server-owned, so it is not deletable from this tab.
const APPT_LINKED = tattoo({
  id: 't-appt',
  description: 'עין עם ריסים',
  appointmentId: 'appt-1',
  photoAttachmentId: 'att-2',
  done: true,
});

const mockFetch = jest.fn<(input: string, init?: RequestInit) => Promise<Response>>();
/** The live list the mock serves and mutates on save / DELETE, so a refetch reflects the change. */
let serverTattoos: Tattoo[] = [];
/** When true, the next GET /tattoos fails once (error → retry path). */
let failNextList = false;
/** When set, GET /tattoos waits on this before responding (so a test can assert the loading state). */
let listGate: Promise<void> | null = null;
/** When set, the next PUT /tattoos/{id} save fails with this `{ error }` body at 422 (server validation). */
let failNextSave: { status: number; body: unknown } | null = null;
/** Ids the mock received a DELETE for, and the last photo attach. */
let deleted: string[] = [];
let attached: { tattooId: string; attachmentId: string } | null = null;

function response(status: number, body: unknown) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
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

beforeEach(() => {
  serverTattoos = [WITH_PHOTO, NO_PHOTO];
  failNextList = false;
  listGate = null;
  failNextSave = null;
  deleted = [];
  attached = null;
  mockPick.mockReset();
  mockFetch.mockReset();
  mockFetch.mockImplementation(async (input, init) => {
    const url = new URL(input);
    const method = init?.method ?? 'GET';
    const path = url.pathname;

    // Presigned upload PUT goes straight to the store (a non-api host) — just accept the bytes.
    if (url.hostname !== 'api.test') return new Response(null, { status: 200 });

    if (method === 'GET' && path === '/tattoos') {
      if (listGate) await listGate;
      if (failNextList) {
        failNextList = false;
        return response(500, { error: { code: 'internal', message: 'boom' } });
      }
      const clientId = url.searchParams.get('clientId');
      return response(200, clientId === CLIENT_ID ? serverTattoos : []);
    }

    // A tattoo photo's presigned download URL (the row thumbnail).
    if (method === 'GET' && /^\/attachments\/[^/]+\/download-url$/.test(path)) {
      return response(200, { downloadUrl: 'http://r2.test/download' });
    }

    // requestUpload: record the attachment and hand back a presigned upload URL.
    if (method === 'PUT' && /^\/attachments\/[^/]+$/.test(path)) {
      const id = path.slice('/attachments/'.length);
      const meta = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return response(200, {
        id,
        version: 0,
        createdAt: '2026-12-14T10:00:00Z',
        updatedAt: '2026-12-14T10:00:00Z',
        width: null,
        height: null,
        uploadUrl: 'http://r2.test/upload',
        ...meta,
      });
    }

    // Attach a photo to a tattoo: flag it on the stored row so a refetch reflects it.
    if (method === 'PUT' && /^\/tattoos\/[^/]+\/photo$/.test(path)) {
      const tattooId = path.slice('/tattoos/'.length, -'/photo'.length);
      const { attachmentId } = JSON.parse(String(init?.body)) as { attachmentId: string };
      attached = { tattooId, attachmentId };
      serverTattoos = serverTattoos.map((t) => (t.id === tattooId ? { ...t, photoAttachmentId: attachmentId } : t));
      const updated = serverTattoos.find((t) => t.id === tattooId)!;
      return response(200, updated);
    }

    // Save a manual tattoo: capture the body, optionally fail, else echo a stored tattoo and append it.
    if (method === 'PUT' && /^\/tattoos\/[^/]+$/.test(path)) {
      if (failNextSave) {
        const { status, body } = failNextSave;
        failNextSave = null;
        return response(status, body);
      }
      const id = path.slice('/tattoos/'.length);
      const body = JSON.parse(String(init?.body)) as Partial<Tattoo>;
      const saved = tattoo({ id, version: 0, done: true, ...body });
      serverTattoos = [saved, ...serverTattoos];
      return response(200, saved);
    }

    if (method === 'DELETE' && /^\/tattoos\/[^/]+$/.test(path)) {
      const id = path.slice('/tattoos/'.length);
      deleted.push(id);
      serverTattoos = serverTattoos.filter((t) => t.id !== id);
      return response(204, null);
    }

    throw new Error(`unexpected request ${method} ${input}`);
  });
  globalThis.fetch = mockFetch as unknown as typeof fetch;
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
});

afterEach(() => {
  queryClient.clear();
});

describe('tattoos list states (tattoos-tab AC1, AC3)', () => {
  it('shows the loading state while the list is fetching', async () => {
    let release!: () => void;
    listGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await render(<ClientTattoos clientId={CLIENT_ID} />, { wrapper: Providers });
    expect(screen.getByLabelText('טוען…')).toBeOnTheScreen();

    release();
    await screen.findByText(WITH_PHOTO.description);
  }, 10000);

  it('shows the empty state when the client has no tattoos', async () => {
    serverTattoos = [];
    await render(<ClientTattoos clientId={CLIENT_ID} />, { wrapper: Providers });
    expect(await screen.findByText('עדיין אין קעקועים')).toBeOnTheScreen();
  });

  it('lists the client tattoos newest-first as the API returns them', async () => {
    await render(<ClientTattoos clientId={CLIENT_ID} />, { wrapper: Providers });

    await screen.findByText(WITH_PHOTO.description);
    const titles = screen
      .getAllByText(new RegExp(`^(${WITH_PHOTO.description}|${NO_PHOTO.description})$`))
      .map((n) => n.props.children);
    expect(titles).toEqual([WITH_PHOTO.description, NO_PHOTO.description]);
  });

  it('shows an error state with retry, and recovers on retry', async () => {
    failNextList = true;
    await render(<ClientTattoos clientId={CLIENT_ID} />, { wrapper: Providers });

    await screen.findByText('לא הצלחנו לטעון את הקעקועים');
    await fireEvent.press(screen.getByRole('button', { name: 'נסו שוב' }));

    expect(await screen.findByText(WITH_PHOTO.description)).toBeOnTheScreen();
  });
});

describe('tattoo row status vs upload affordance (tattoos-tab AC2)', () => {
  it('shows the done status for a tattoo with a photo and the upload affordance for one without', async () => {
    await render(<ClientTattoos clientId={CLIENT_ID} />, { wrapper: Providers });

    await screen.findByText(WITH_PHOTO.description);
    // A photo → the "בוצע · מופיע בגלריה" status; no photo → the "העלאת תמונה" button (exactly one here).
    expect(screen.getByText('בוצע · מופיע בגלריה')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'העלאת תמונה' })).toBeOnTheScreen();
  });
});

describe('add a manual tattoo (tattoos-tab AC4, AC5)', () => {
  /** Opens the add-tattoo form. */
  async function openForm() {
    await render(<ClientTattoos clientId={CLIENT_ID} />, { wrapper: Providers });
    await screen.findByText(WITH_PHOTO.description);
    await fireEvent.press(screen.getByRole('button', { name: 'הוספת קעקוע' }));
    await screen.findByLabelText('תיאור');
  }

  it('keeps שמירה disabled until both description and date are filled', async () => {
    await openForm();
    expect(screen.getByRole('button', { name: 'שמירה' })).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('תיאור'), 'ורד חדש');
    expect(screen.getByRole('button', { name: 'שמירה' })).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('תאריך'), '12.03.2026');
    expect(screen.getByRole('button', { name: 'שמירה' })).toBeEnabled();
  });

  it('shows an inline error for an invalid date', async () => {
    await openForm();
    await fireEvent.changeText(screen.getByLabelText('תיאור'), 'ורד חדש');
    await fireEvent.changeText(screen.getByLabelText('תאריך'), 'לא תאריך');
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));

    expect(await screen.findByText('תאריך לא תקין (יום.חודש.שנה)')).toBeOnTheScreen();
  });

  it('creates a manual tattoo, toasts, and appends it to the list', async () => {
    await openForm();
    await fireEvent.changeText(screen.getByLabelText('תיאור'), 'ורד חדש');
    await fireEvent.changeText(screen.getByLabelText('תאריך'), '12.03.2026');
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));

    expect(await screen.findByText('הקעקוע נשמר')).toBeOnTheScreen();
    expect(await screen.findByText('ורד חדש')).toBeOnTheScreen();
  });

  it('maps a server validation_failed to an inline field message', async () => {
    failNextSave = { status: 422, body: { error: { code: 'validation_failed', details: { fields: { description: 'bad' } } } } };
    await openForm();
    await fireEvent.changeText(screen.getByLabelText('תיאור'), 'ורד חדש');
    await fireEvent.changeText(screen.getByLabelText('תאריך'), '12.03.2026');
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));

    expect(await screen.findByText('יש להזין תיאור, עד 200 תווים')).toBeOnTheScreen();
  });
});

describe('delete a manual tattoo (tattoos-tab AC8)', () => {
  it('offers delete on a manual tattoo but not on an appointment-linked one', async () => {
    serverTattoos = [NO_PHOTO, APPT_LINKED];
    await render(<ClientTattoos clientId={CLIENT_ID} />, { wrapper: Providers });

    await screen.findByText(APPT_LINKED.description);
    expect(screen.getByLabelText(`מחיקת קעקוע: ${NO_PHOTO.description}`)).toBeOnTheScreen();
    expect(screen.queryByLabelText(`מחיקת קעקוע: ${APPT_LINKED.description}`)).toBeNull();
  });

  // Runs the real delete mutation + its awaited list invalidation; react-query's setTimeout-based scheduler
  // can starve under parallel CPU load, so give the flow explicit headroom (mirrors client-quotes.test.tsx).
  it(
    'deletes a manual tattoo after confirm and drops it from the list',
    async () => {
      await render(<ClientTattoos clientId={CLIENT_ID} />, { wrapper: Providers });
      await screen.findByText(NO_PHOTO.description);

      await fireEvent.press(screen.getByLabelText(`מחיקת קעקוע: ${NO_PHOTO.description}`));
      await fireEvent.press(await screen.findByRole('button', { name: 'מחיקה' }));

      await waitFor(() => expect(deleted).toContain(NO_PHOTO.id), { timeout: 8000 });
      await waitFor(() => expect(screen.queryByText(NO_PHOTO.description)).toBeNull(), { timeout: 8000 });
      expect(screen.getByText(WITH_PHOTO.description)).toBeOnTheScreen();
    },
    20000,
  );
});

describe('attach a photo (tattoos-tab AC6)', () => {
  it(
    'uploads and attaches a picked image to a photo-less tattoo, then toasts',
    async () => {
      mockPick.mockResolvedValue({
        status: 'picked',
        photo: { mimeType: 'image/jpeg', sizeBytes: 1234, width: 100, height: 100, body: new Blob(['x'], { type: 'image/jpeg' }) },
      });
      serverTattoos = [NO_PHOTO];
      await render(<ClientTattoos clientId={CLIENT_ID} />, { wrapper: Providers });
      await screen.findByText(NO_PHOTO.description);

      await fireEvent.press(screen.getByRole('button', { name: 'העלאת תמונה' }));

      expect(await screen.findByText('התמונה נשמרה')).toBeOnTheScreen();
      await waitFor(() => expect(attached?.tattooId).toBe(NO_PHOTO.id), { timeout: 8000 });
    },
    20000,
  );

  it('toasts a permission error when the picker is denied', async () => {
    mockPick.mockResolvedValue({ status: 'denied' });
    serverTattoos = [NO_PHOTO];
    await render(<ClientTattoos clientId={CLIENT_ID} />, { wrapper: Providers });
    await screen.findByText(NO_PHOTO.description);

    await fireEvent.press(screen.getByRole('button', { name: 'העלאת תמונה' }));

    expect(await screen.findByText('אין הרשאה לגשת לתמונות.')).toBeOnTheScreen();
    expect(attached).toBeNull();
  });
});
