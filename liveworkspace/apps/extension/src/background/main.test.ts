import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetChrome } from '../test/setup';

let chromeStub: ReturnType<typeof resetChrome>;
/** Who liveworkspace.app says is signed in: an account's id, null for a guest, or 'down' for no answer. */
let who: string | null;
let cached: Map<string, Response>;

const json = (body: unknown) => new Response(JSON.stringify(body));

beforeEach(() => {
  vi.resetModules();
  chromeStub = resetChrome();
  who = 'u1';
  cached = new Map();
  vi.stubGlobal('caches', {
    open: async () => ({
      match: async (url: string) => cached.get(url)?.clone(),
      put: async (url: string, res: Response) => void cached.set(url, res),
      keys: async () => [...cached.keys()],
    }),
    delete: async () => (cached.clear(), true),
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const url = String(input);
      if (url.endsWith('/workspace-token')) {
        if (who === 'down') throw new TypeError('Failed to fetch');
        if (who === null) return json({ kind: 'guest' });
        return json({ kind: 'account', token: 'h.e30.s', sub: who, expiresAt: Date.now() + 9e5 });
      }
      if (url.includes('/previews/')) return new Response('<svg/>');
      if (url.includes('/inbox')) return json({ threads: [], actions: [], read: {} });
      return json({});
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const load = async () => (await import('./main')).handlers;
const preview = { id: 'd1', v: 1, appearance: 'light' as const };

describe('who is signed in', () => {
  it('drops the kept previews when the person signed out or changed account on the website', async () => {
    const handlers = await load();
    await handlers.session();
    await handlers.preview(preview);
    await vi.waitFor(() => expect(cached.size).toBe(1));
    // The same person asked again keeps them.
    await handlers.session({ fresh: true });
    expect(cached.size).toBe(1);
    who = 'u2';
    await handlers.session({ fresh: true });
    expect(cached.size).toBe(0);
    await handlers.preview({ ...preview, id: 'd2' });
    await vi.waitFor(() => expect(cached.size).toBe(1));
    who = null;
    await handlers.session({ fresh: true });
    expect(cached.size).toBe(0);
  });

  it('learns the Inbox afresh for another account, so none of its old rows are announced', async () => {
    const handlers = await load();
    await handlers.session();
    await chromeStub.storage.session.set({ inboxNotified: ['t@1'], callsSeen: ['s1'] });
    who = 'u2';
    await handlers.session({ fresh: true });
    expect(await chromeStub.storage.session.get(['inboxNotified', 'callsSeen'])).toEqual({});
  });

  it('never asks the person to sign in only because liveworkspace gave no answer', async () => {
    who = 'down';
    await load();
    chromeStub.alarms.onAlarm.fire({ name: 'poll' });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    await new Promise((done) => setTimeout(done, 20));
    expect(chromeStub.action.setTitle).not.toHaveBeenCalled();
    who = null;
    chromeStub.alarms.onAlarm.fire({ name: 'poll' });
    await vi.waitFor(() =>
      expect(chromeStub.action.setTitle).toHaveBeenCalledWith({ title: 'liveworkspace: sign in' }),
    );
  });
});

// Signing out on the website (extension.md "Sign-in", "What a sign-out clears"): the page says so, and everything of the
// person's goes then, with no page of the extension open.
describe('signing out on the website', () => {
  const SITE = { origin: 'https://www.liveworkspace.app' };
  const tell = () =>
    new Promise<unknown>((reply) =>
      chromeStub.runtime.onMessageExternal.fire({ type: 'signed-out' }, SITE, reply),
    );
  const lists = () => Object.keys(localStorage).filter((k) => k.startsWith('lw-cache:'));
  const settings = {
    liveLinks: true,
    newTab: true,
    callNotifications: false,
    inboxNotifications: false,
    appearance: 'dark',
    newTabLayout: { backdrop: 'dots', greeting: false, make: true, widgets: [] },
  };

  async function signedInWithThingsKept() {
    const handlers = await load();
    await handlers.session();
    await handlers.preview(preview);
    await vi.waitFor(() => expect(cached.size).toBe(1));
    localStorage.setItem('lw-cache:owner', 'u1');
    localStorage.setItem('lw-cache:home:', '["Q1 Launch"]');
    localStorage.setItem('lw-newtab-on', '1');
    localStorage.setItem('popup-size', '{"w":600}');
    await chromeStub.storage.sync.set({
      settings: { ...settings, team: 't1', lastPlaces: { plan: { itemId: 'p', title: 'Q1' } } },
    });
    await chromeStub.storage.session.set({
      inboxNotified: ['t@1'],
      callsSeen: ['s1'],
      panelItem: { itemId: 'd1' },
      pendingAsk: { question: 'Q1?' },
      callWindows: [7],
    });
    chromeStub.notifications.getAll.mockResolvedValue({ 'open:x': true });
    // The first answer in a new browser clears once, since whose things are there isn't known.
    chromeStub.offscreen.createDocument.mockClear();
    return handlers;
  }

  it('clears the lists and everything else of theirs at once, the network down or not', async () => {
    await signedInWithThingsKept();
    who = 'down';
    expect(await tell()).toEqual({ type: 'signed-out' });
    expect(lists()).toEqual([]);
    expect(cached.size).toBe(0);
    expect(await chromeStub.storage.session.get(null)).toEqual({ callWindows: [7] });
    expect(await chromeStub.storage.local.get(null)).toEqual({ keptFor: '' });
    expect(chromeStub.notifications.clear).toHaveBeenCalledWith('open:x');
    expect(chromeStub.action.setBadgeText).toHaveBeenLastCalledWith({ text: '' });
  });

  it('keeps the settings that are not about the person, and its own look', async () => {
    await signedInWithThingsKept();
    who = null;
    await tell();
    const kept = (await chromeStub.storage.sync.get('settings')).settings as object;
    expect(kept).toMatchObject({ ...settings, newTabLayout: { backdrop: 'dots' } });
    expect(kept).toMatchObject({ team: null, lastPlaces: {} });
    expect(localStorage.getItem('lw-newtab-on')).toBe('1');
    expect(localStorage.getItem('popup-size')).toBe('{"w":600}');
  });

  it('opens its clearing page once and closes it, one at a time', async () => {
    await signedInWithThingsKept();
    who = null;
    await Promise.all([tell(), tell()]);
    await tell();
    expect(chromeStub.offscreen.createDocument).toHaveBeenCalledTimes(1);
    expect(chromeStub.offscreen.createDocument).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'offscreen/index.html', reasons: ['LOCAL_STORAGE'] }),
    );
    expect(chromeStub.offscreen.closeDocument).toHaveBeenCalled();
  });

  it('never told, clears them when it starts, and only an answer does it', async () => {
    await signedInWithThingsKept();
    // The browser closed and opened again: the token is gone with its session.
    await chromeStub.storage.session.clear();
    vi.resetModules();
    who = 'down';
    await load();
    chromeStub.runtime.onStartup.fire();
    await vi.waitFor(() => expect(chromeStub.alarms.create).toHaveBeenCalled());
    await new Promise((done) => setTimeout(done, 20));
    expect(lists()).toHaveLength(2);
    who = null;
    chromeStub.runtime.onStartup.fire();
    await vi.waitFor(() => expect(lists()).toEqual([]));
    expect(cached.size).toBe(0);
  });

  it('clears what a copy from before this left behind, without touching synced settings', async () => {
    await chromeStub.storage.sync.set({ settings: { ...settings, team: 't1' } });
    localStorage.setItem('lw-cache:owner', 'u1');
    who = null;
    await load();
    chromeStub.runtime.onInstalled.fire({ reason: 'update' });
    await vi.waitFor(() => expect(lists()).toEqual([]));
    await vi.waitFor(async () =>
      expect(await chromeStub.storage.local.get('keptFor')).toEqual({ keptFor: '' }),
    );
    expect(await chromeStub.storage.sync.get('settings')).toMatchObject({
      settings: { team: 't1' },
    });
  });

  it('tries again at the next check when clearing failed', async () => {
    await signedInWithThingsKept();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    who = null;
    chromeStub.offscreen.createDocument.mockRejectedValue(new Error('busy'));
    expect(await tell()).toEqual({ type: 'error', reason: 'failed' });
    chromeStub.alarms.onAlarm.fire({ name: 'poll' });
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
    expect(lists()).toHaveLength(2);
    chromeStub.offscreen.createDocument.mockImplementation(async () =>
      (await import('../shared/cached')).forgetCached(),
    );
    chromeStub.alarms.onAlarm.fire({ name: 'poll' });
    await vi.waitFor(() => expect(lists()).toEqual([]));
    warn.mockRestore();
  });

  it('keeps the same person’s things when they sign in again, and starts afresh for another', async () => {
    const handlers = await signedInWithThingsKept();
    await handlers.session({ fresh: true });
    expect(lists()).toHaveLength(2);
    expect(chromeStub.offscreen.createDocument).not.toHaveBeenCalled();
    who = 'u2';
    await handlers.session({ fresh: true });
    expect(lists()).toEqual([]);
    expect(await chromeStub.storage.local.get('keptFor')).toEqual({ keptFor: 'u2' });
  });

  it('keeps nothing of an answer that lands after the sign-out', async () => {
    const handlers = await signedInWithThingsKept();
    let release!: () => void;
    const held = new Promise<void>((done) => (release = done));
    const plain = vi.mocked(fetch).getMockImplementation()!;
    let asked = 0;
    const live = {
      item: { id: 'd1', app: 'livehuddle', title: 'Q1 Launch' },
      call: { people: 1, names: ['Ada'], link: 'x' },
    };
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = input as string;
      if (!/\/api\/index\/(inbox|items)/.test(url)) return plain(input, init);
      asked += 1;
      await held;
      return url.includes('/inbox')
        ? json({ threads: [], actions: [], read: {} })
        : json({ items: [], dash: { live: [live], calls: {}, pins: [] } });
    });
    const answers = Promise.allSettled([handlers.inbox(), handlers.home()]);
    await vi.waitFor(() => expect(asked).toBe(2));
    who = null;
    await tell();
    release();
    expect((await answers).map((a) => a.status)).toEqual(['rejected', 'rejected']);
    expect(await handlers.liveCalls()).toEqual([]);
    expect(chromeStub.action.setBadgeText).toHaveBeenLastCalledWith({ text: '' });
  });

  it('Sign Out in the extension clears the same', async () => {
    const handlers = await signedInWithThingsKept();
    who = null;
    chromeStub.scripting.executeScript.mockResolvedValue([{ result: true }]);
    chromeStub.tabs.query.mockResolvedValue([{ id: 3 }] as never);
    await handlers.signOut();
    expect(lists()).toEqual([]);
    expect(cached.size).toBe(0);
  });
});
