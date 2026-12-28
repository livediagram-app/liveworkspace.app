// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The accounts API's `/get-session`, answered here: the accounts Worker adds the profile's colour to its user.
const call = vi.hoisted(() => vi.fn());
vi.mock('./accounts', async (original) => ({
  ...(await original<typeof import('./accounts')>()),
  call,
}));

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  vi.resetModules();
  call.mockReset();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function mount() {
  const session = await import('./session');
  function Show() {
    return <>{JSON.stringify(session.useSession())}</>;
  }
  await act(async () => root.render(<Show />));
  return { session, shown: () => JSON.parse(host.textContent ?? 'null') as unknown };
}

describe("the header's session", () => {
  it("carries the profile's colour from /get-session, and only one that is safe to paint", async () => {
    call.mockResolvedValue({
      ok: true,
      data: {
        user: {
          id: 'user_ada',
          givenName: 'Ada',
          name: 'Ada Lovelace',
          color: '#ef4444',
          email: 'ada@example.com',
          createdAt: '2026-10-23T15:13:54.270Z',
        },
      },
    });
    const { shown } = await mount();
    // With the address and when the account was made, for Settings' Profile header, and the id, for its Delete
    // Account (Work Tracker 1758).
    expect(shown()).toEqual({
      state: 'in',
      name: 'Ada',
      fullName: 'Ada Lovelace',
      colour: '#ef4444',
      email: 'ada@example.com',
      id: 'user_ada',
      joined: '2026-10-23T15:13:54.270Z',
      picture: null,
    });
    expect(call).toHaveBeenCalledTimes(1);
    // With the browser's time zone, which the accounts Worker keeps for the send window.
    expect(call).toHaveBeenCalledWith('/get-session', undefined, {
      'x-time-zone': Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it('is null for Automatic, and for a colour that is not safe to paint', async () => {
    call.mockResolvedValue({ ok: true, data: { user: { name: 'Ada', color: 'url(x)' } } });
    const { shown } = await mount();
    expect(shown()).toMatchObject({ state: 'in', colour: null });
  });

  it('carries the Google picture from /get-session, and only a Google one', async () => {
    const picture = 'https://lh3.googleusercontent.com/a/ada=s96-c';
    call.mockResolvedValue({ ok: true, data: { user: { name: 'Ada', image: picture } } });
    const { shown } = await mount();
    expect(shown()).toMatchObject({ state: 'in', picture });
  });

  it('draws no picture for one that is not Google’s', async () => {
    call.mockResolvedValue({
      ok: true,
      data: { user: { name: 'Ada', image: 'https://evil.example/ada.png' } },
    });
    const { shown } = await mount();
    expect(shown()).toMatchObject({ state: 'in', picture: null });
  });

  it('repaints at once when Settings › Profile picks a colour, with no request', async () => {
    call.mockResolvedValue({ ok: true, data: { user: { name: 'Ada', color: null } } });
    const { session, shown } = await mount();
    act(() => session.setSessionColour('#0ea5e9'));
    expect(shown()).toMatchObject({ colour: '#0ea5e9' });
    act(() => session.setSessionColour(null));
    expect(shown()).toMatchObject({ colour: null });
    expect(call).toHaveBeenCalledTimes(1);
  });
});

describe('no answer from the accounts service', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const ada = { ok: true, status: 200, data: { user: { name: 'Ada' } } };

  it.each([0, 503])('is not signed out: a %i is asked again', async (status) => {
    call.mockResolvedValueOnce({ ok: false, status, data: {} }).mockResolvedValue(ada);
    const { session, shown } = await mount();
    expect(shown()).toEqual({ state: 'checking' });
    await act(() => vi.advanceTimersByTimeAsync(session.SESSION_RETRY_MS[0]!));
    expect(shown()).toMatchObject({ state: 'in', name: 'Ada' });
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('reads as signed out past the last try, and asks again when the connection is back', async () => {
    call.mockResolvedValue({ ok: false, status: 0, data: {} });
    const { shown } = await mount();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(shown()).toEqual({ state: 'out' });
    expect(call).toHaveBeenCalledTimes(3);
    call.mockResolvedValue(ada);
    await act(async () => void window.dispatchEvent(new Event('online')));
    expect(shown()).toMatchObject({ state: 'in', name: 'Ada' });
    await act(async () => void window.dispatchEvent(new Event('online')));
    expect(call).toHaveBeenCalledTimes(4);
  });

  it('takes a refusal as signed out at once', async () => {
    call.mockResolvedValue({ ok: false, status: 401, data: {} });
    const { shown } = await mount();
    expect(shown()).toEqual({ state: 'out' });
  });
});

describe('signing out', () => {
  afterEach(() => vi.unstubAllGlobals());

  it("forgets this browser's phone notifications on its own door first, then ends the session", async () => {
    const order: string[] = [];
    const unsubscribe = vi.fn(async () => {
      order.push('unsubscribe');
      return true;
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistration: async () => ({
          pushManager: {
            getSubscription: async () => ({
              endpoint: 'https://fcm.googleapis.com/x',
              unsubscribe,
            }),
          },
        }),
      },
    });
    const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
      order.push(`${init?.method} ${url as string}`);
      return Response.json({ removed: true });
    });
    vi.stubGlobal('fetch', fetchMock);
    call.mockImplementation(async (path: string) => {
      order.push(`call ${path}`);
      return { ok: true, data: {} };
    });
    try {
      const { signOut } = await import('./session');
      expect(await signOut()).toBe(true);
      expect(order).toEqual(['DELETE /api/account/push/devices', 'unsubscribe', 'call /sign-out']);
      expect(JSON.parse(fetchMock.mock.calls[0]![1]!.body as string)).toEqual({
        endpoint: 'https://fcm.googleapis.com/x',
      });
    } finally {
      Reflect.deleteProperty(navigator, 'serviceWorker');
    }
  });
});
