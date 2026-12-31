// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { writeThisBrowser, type ThisBrowserItem } from '@liveworkspace/explorer/this-browser';
import {
  OFFLINE_POINTERS_ARCHIVED_MAX,
  OFFLINE_POINTERS_MAX,
  OFFLINE_POINTER_TITLE_MAX,
} from '@liveworkspace/index-client';
import { configureWorkbench, resetWorkbenchForTests, WORKBENCH_DEFAULTS } from '../bindings';
import { testBindings } from './testing/bindings';
import {
  OFFLINE_POINTERS_DEBOUNCE_MS,
  OFFLINE_POINTERS_REFRESH_MS,
  offlinePointerLists,
  offlinePointerSig,
  offlinePointerWho,
  offlinePointersDue,
  offlinePointersSentKey,
  sendOfflinePointers,
  startOfflinePointers,
} from './offline-pointers';

// liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app": the app's side of the pointers.

const b64 = (o: object) =>
  btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jwt = (claims: object) => `h.${b64(claims)}.s`;
const GUEST = jwt({ sub: 'guest_1', kind: 'guest' });
const ACCOUNT = jwt({ sub: 'u1', sid: 's1' });

const item = (id: string, over: Partial<ThisBrowserItem> = {}): ThisBrowserItem => ({
  id,
  title: id,
  createdAt: 1,
  updatedAt: 2,
  lastOpenedAt: null,
  trashedAt: null,
  ...over,
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
  resetWorkbenchForTests();
});

describe('offlinePointerLists', () => {
  it('keeps the live, touched items, newest change first, their titles cut', () => {
    const long = 'x'.repeat(OFFLINE_POINTER_TITLE_MAX + 5);
    const { items: list, archived } = offlinePointerLists([
      item('old', { updatedAt: 5 }),
      item('new', { updatedAt: 9, title: long }),
      item('untouched', { createdAt: 3, updatedAt: 3 }),
      item('trashed', { trashedAt: 4 }),
      item('archived', { archivedAt: 4 }),
      item('unarchived', { archivedAt: null, updatedAt: 7 }),
    ]);
    expect(list.map((i) => i.id)).toEqual(['new', 'unarchived', 'old']);
    expect(list[0]!.title.length).toBeLessThanOrEqual(OFFLINE_POINTER_TITLE_MAX);
    expect(list[2]).toEqual({ id: 'old', title: 'old', updatedAt: 5 });
    // Apart from the live ones, never marked among them; nothing in the Trash is sent.
    expect(archived).toEqual([{ id: 'archived', title: 'archived', updatedAt: 2 }]);
  });

  it('sends at most the cap', () => {
    const many = Array.from({ length: OFFLINE_POINTERS_MAX + 3 }, (_, n) =>
      item(`i${n}`, { updatedAt: n + 2 }),
    );
    expect(offlinePointerLists(many).items).toHaveLength(OFFLINE_POINTERS_MAX);
  });

  it('cuts the archived ones to a limit of their own, so they never push a live one out', () => {
    const many = Array.from({ length: OFFLINE_POINTERS_ARCHIVED_MAX + 3 }, (_, n) =>
      item(`a${n}`, { updatedAt: n + 100, archivedAt: 1 }),
    );
    const { items, archived } = offlinePointerLists([item('live'), ...many]);
    expect(items.map((i) => i.id)).toEqual(['live']);
    expect(archived).toHaveLength(OFFLINE_POINTERS_ARCHIVED_MAX);
    expect(archived![0]!.id).toBe(`a${OFFLINE_POINTERS_ARCHIVED_MAX + 2}`);
  });

  it('sends one archived untouched, not one archived and then trashed, and no list for none', () => {
    expect(
      offlinePointerLists([
        item('untouched', { createdAt: 2, archivedAt: 4 }),
        item('binned', { archivedAt: 4, trashedAt: 5 }),
      ]),
    ).toEqual({ items: [], archived: [{ id: 'untouched', title: 'untouched', updatedAt: 2 }] });
    expect(offlinePointerLists([item('a')])).not.toHaveProperty('archived');
  });
});

describe('offlinePointerSig', () => {
  it('counts the items and changes with what they say', () => {
    const a = offlinePointerSig({ items: [{ id: 'a', title: 'A', updatedAt: 1 }] });
    expect(a.startsWith('1.')).toBe(true);
    expect(offlinePointerSig({ items: [{ id: 'a', title: 'B', updatedAt: 1 }] })).not.toBe(a);
    expect(offlinePointerSig({ items: [{ id: 'a', title: 'A', updatedAt: 1 }] })).toBe(a);
  });

  it('is the live list’s own while nothing is archived, and changes when one is', () => {
    const pointer = { id: 'a', title: 'A', updatedAt: 1 };
    // What an app from before archived ones were sent kept for this list: not sent again for the new shape.
    expect(offlinePointerSig({ items: [pointer] })).toBe('1.15samob');
    expect(offlinePointerSig({ items: [pointer], archived: [] })).toBe('1.15samob');
    const archived = offlinePointerSig({ items: [], archived: [pointer] });
    expect(archived).not.toBe(offlinePointerSig({ items: [pointer] }));
    expect(archived).not.toBe(offlinePointerSig({ items: [] }));
  });
});

describe('offlinePointerWho', () => {
  it('names a guest by its id twice, and an account by its session', () => {
    expect(offlinePointerWho(GUEST)).toBe('guest_1:guest_1');
    expect(offlinePointerWho(ACCOUNT)).toBe('u1:s1');
  });

  it('names no one for a token it cannot read or with no session', () => {
    expect(offlinePointerWho(null)).toBeNull();
    expect(offlinePointerWho('nodots')).toBeNull();
    expect(offlinePointerWho('h.!!!.s')).toBeNull();
    expect(offlinePointerWho(jwt({ kind: 'guest' }))).toBeNull();
    expect(offlinePointerWho(jwt({ sub: '' }))).toBeNull();
    expect(offlinePointerWho(jwt({ sub: 'u1' }))).toBeNull();
    expect(offlinePointerWho(jwt({ sub: 'u1', sid: '' }))).toBeNull();
  });
});

describe('offlinePointersDue', () => {
  const sig = offlinePointerSig({ items: [{ id: 'a', title: 'A', updatedAt: 1 }] });
  const empty = offlinePointerSig({ items: [] });

  it('sends a first list, and a first empty one never', () => {
    expect(offlinePointersDue(null, 'w', sig, 0)).toBe(true);
    expect(offlinePointersDue(null, 'w', empty, 0)).toBe(false);
  });

  it('sends again for someone else in this browser', () => {
    expect(offlinePointersDue({ who: 'x', sig, at: 0 }, 'w', sig, 0)).toBe(true);
    expect(offlinePointersDue({ who: 'x', sig, at: 0 }, 'w', empty, 0)).toBe(false);
  });

  it('sends a change, an emptied list included', () => {
    expect(offlinePointersDue({ who: 'w', sig: empty, at: 0 }, 'w', sig, 0)).toBe(true);
    expect(offlinePointersDue({ who: 'w', sig, at: 0 }, 'w', empty, 0)).toBe(true);
  });

  it('sends the same list again once a day, an empty one never', () => {
    const sent = { who: 'w', sig, at: 1000 };
    expect(offlinePointersDue(sent, 'w', sig, 1000 + OFFLINE_POINTERS_REFRESH_MS - 1)).toBe(false);
    expect(offlinePointersDue(sent, 'w', sig, 1000 + OFFLINE_POINTERS_REFRESH_MS)).toBe(true);
    const none = { who: 'w', sig: empty, at: 0 };
    expect(offlinePointersDue(none, 'w', empty, OFFLINE_POINTERS_REFRESH_MS * 2)).toBe(false);
  });
});

describe('sendOfflinePointers', () => {
  const read = () => [item('a')];

  it('sends the list as the token’s person, and remembers it', async () => {
    const put = vi.fn().mockResolvedValue(undefined);
    const result = await sendOfflinePointers('livediagram', {
      token: async () => GUEST,
      put,
      read,
      now: () => 50,
    });
    expect(result).toBe('sent');
    expect(put).toHaveBeenCalledWith(
      'livediagram',
      { items: [{ id: 'a', title: 'a', updatedAt: 2 }] },
      GUEST,
    );
    const sent = JSON.parse(localStorage.getItem(offlinePointersSentKey('livediagram'))!);
    expect(sent).toEqual({ who: 'guest_1:guest_1', sig: expect.any(String), at: 50 });
    // Sent already: the same list within the day sends nothing.
    expect(
      await sendOfflinePointers('livediagram', {
        token: async () => GUEST,
        put,
        read,
        now: () => 60,
      }),
    ).toBe('skipped');
    expect(put).toHaveBeenCalledTimes(1);
    // Forced: sent again though nothing changed (an entry whose write was never remembered).
    expect(
      await sendOfflinePointers('livediagram', {
        token: async () => GUEST,
        put,
        read,
        now: () => 70,
        force: true,
      }),
    ).toBe('sent');
    expect(put).toHaveBeenCalledTimes(2);
  });

  it('sends nothing with no token, or one that names no session', async () => {
    const put = vi.fn();
    expect(await sendOfflinePointers('livediagram', { token: async () => null, put, read })).toBe(
      'skipped',
    );
    expect(
      await sendOfflinePointers('livediagram', { token: async () => jwt({ sub: 'u' }), put, read }),
    ).toBe('skipped');
    expect(put).not.toHaveBeenCalled();
  });

  it('leaves what was sent as it was when the write fails', async () => {
    const put = vi.fn().mockRejectedValue(new Error('down'));
    await expect(
      sendOfflinePointers('livediagram', { token: async () => GUEST, put, read }),
    ).rejects.toThrow('down');
    expect(localStorage.getItem(offlinePointersSentKey('livediagram'))).toBeNull();
  });

  it('reads a broken record as none, and sends without one when storage is off', async () => {
    localStorage.setItem(offlinePointersSentKey('livediagram'), '{bad');
    const put = vi.fn().mockResolvedValue(undefined);
    expect(await sendOfflinePointers('livediagram', { token: async () => GUEST, put, read })).toBe(
      'sent',
    );
    localStorage.setItem(offlinePointersSentKey('liveplanner'), JSON.stringify({ who: 1 }));
    expect(await sendOfflinePointers('liveplanner', { token: async () => GUEST, put, read })).toBe(
      'sent',
    );
    expect(
      await sendOfflinePointers('livehuddle', { token: async () => GUEST, put, read, store: null }),
    ).toBe('sent');
    expect(localStorage.getItem(offlinePointersSentKey('livehuddle'))).toBeNull();
  });

  it('still answers sent when this browser will not keep the record', async () => {
    const store = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
    } as unknown as Storage;
    const put = vi.fn().mockResolvedValue(undefined);
    expect(
      await sendOfflinePointers('livediagram', { token: async () => GUEST, put, read, store }),
    ).toBe('sent');
  });

  it('goes without storage when the browser blocks it', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });
    const put = vi.fn().mockResolvedValue(undefined);
    expect(await sendOfflinePointers('livediagram', { token: async () => GUEST, put, read })).toBe(
      'sent',
    );
  });

  it('goes without storage on the server', async () => {
    const put = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('window', undefined);
    expect(await sendOfflinePointers('livediagram', { token: async () => GUEST, put, read })).toBe(
      'sent',
    );
  });

  it('by default asks the app for its bearer, reads this browser’s list and PUTs it to the index', async () => {
    configureWorkbench(
      testBindings({ api: { ...WORKBENCH_DEFAULTS.api, currentBearer: async () => ACCOUNT } }),
    );
    writeThisBrowser('liveplanner', [item('p1')]);
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    expect(await sendOfflinePointers('liveplanner')).toBe('sent');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/index\/offline-pointers\/liveplanner$/);
    expect(init).toMatchObject({
      method: 'PUT',
      keepalive: true,
      headers: { Authorization: `Bearer ${ACCOUNT}`, 'Content-Type': 'application/json' },
    });
    expect(JSON.parse(init.body as string)).toEqual({
      items: [{ id: 'p1', title: 'p1', updatedAt: 2 }],
    });
  });

  it('sends an archived one, and drops keepalive for a body a browser would refuse it on', async () => {
    configureWorkbench(
      testBindings({ api: { ...WORKBENCH_DEFAULTS.api, currentBearer: async () => ACCOUNT } }),
    );
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    writeThisBrowser('liveplanner', [item('p1', { archivedAt: 5 })]);
    await sendOfflinePointers('liveplanner');
    const sent = () => fetchMock.mock.lastCall![1] as RequestInit;
    expect(JSON.parse(sent().body as string)).toEqual({
      items: [],
      archived: [{ id: 'p1', title: 'p1', updatedAt: 2 }],
    });
    expect(sent().keepalive).toBe(true);
    writeThisBrowser(
      'liveplanner',
      Array.from({ length: 100 }, (_, n) =>
        item(`p${n}`, { title: '計'.repeat(300), archivedAt: n % 2 ? 5 : null }),
      ),
    );
    await sendOfflinePointers('liveplanner');
    expect(sent().keepalive).toBe(false);
  });

  it('throws on an index that refuses the write', async () => {
    configureWorkbench(
      testBindings({ api: { ...WORKBENCH_DEFAULTS.api, currentBearer: async () => GUEST } }),
    );
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }));
    await expect(sendOfflinePointers('livediagram', { read })).rejects.toThrow(
      'offline pointers 429',
    );
  });
});

describe('startOfflinePointers', () => {
  beforeEach(() => vi.useFakeTimers());

  const setup = (put = vi.fn().mockResolvedValue(undefined)) => {
    let onChange = () => {};
    const unsubscribe = vi.fn();
    let items = [item('a')];
    const deps = {
      token: async () => GUEST,
      put,
      read: () => items,
      subscribe: (_app: string, cb: () => void) => {
        onChange = cb;
        return unsubscribe;
      },
    };
    const stop = startOfflinePointers('livediagram', deps);
    return {
      put,
      stop,
      unsubscribe,
      change: (next: ThisBrowserItem[]) => {
        items = next;
        onChange();
      },
    };
  };

  it('checks once the page settles, and again two seconds after a change', async () => {
    const { put, change, stop, unsubscribe } = setup();
    expect(put).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS);
    expect(put).toHaveBeenCalledTimes(1);
    change([item('a'), item('b', { updatedAt: 3 })]);
    change([item('a'), item('b', { updatedAt: 4 })]);
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS);
    expect(put).toHaveBeenCalledTimes(2);
    stop();
    expect(unsubscribe).toHaveBeenCalled();
  });

  it('sends a change still waiting as the page hides or goes', async () => {
    const { put, change, stop } = setup();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(put).not.toHaveBeenCalled();
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(put).toHaveBeenCalledTimes(1);
    // Nothing waiting: hiding again sends nothing.
    document.dispatchEvent(new Event('visibilitychange'));
    change([item('a', { updatedAt: 9 })]);
    window.dispatchEvent(new Event('pagehide'));
    await vi.advanceTimersByTimeAsync(0);
    expect(put).toHaveBeenCalledTimes(2);
    stop();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });

  it('runs one send at a time, and sends again after one that was in flight', async () => {
    let release = () => {};
    const put = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const { change, stop } = setup(put);
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS);
    expect(put).toHaveBeenCalledTimes(1);
    change([item('a', { updatedAt: 7 })]);
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS);
    expect(put).toHaveBeenCalledTimes(1);
    release();
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS);
    expect(put).toHaveBeenCalledTimes(2);
    release();
    await vi.advanceTimersByTimeAsync(0);
    stop();
  });

  it('asks nothing more once stopped, a send in flight included', async () => {
    let release = () => {};
    const put = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const { change, stop } = setup(put);
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS);
    change([item('a', { updatedAt: 7 })]);
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS);
    stop();
    release();
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS * 2);
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('stops with no timer waiting, and swallows a failed send', async () => {
    const { put, stop } = setup(vi.fn().mockRejectedValue(new Error('down')));
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS);
    expect(put).toHaveBeenCalledTimes(1);
    stop();
  });

  it('listens to this browser’s list by default', async () => {
    const put = vi.fn().mockResolvedValue(undefined);
    const stop = startOfflinePointers('livediagram', { token: async () => GUEST, put });
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS);
    expect(put).not.toHaveBeenCalled();
    writeThisBrowser('livediagram', [item('d1')]);
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS);
    expect(put).toHaveBeenCalledTimes(1);
    stop();
  });

  it('drops a check still waiting when stopped', async () => {
    const { put, stop } = setup();
    stop();
    await vi.advanceTimersByTimeAsync(OFFLINE_POINTERS_DEBOUNCE_MS);
    expect(put).not.toHaveBeenCalled();
  });

  it('does nothing on the server', () => {
    vi.stubGlobal('window', undefined);
    const stop = startOfflinePointers('livediagram');
    expect(stop()).toBeUndefined();
  });
});
