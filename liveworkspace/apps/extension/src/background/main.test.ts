import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetChrome } from '../test/setup';

let chromeStub: ReturnType<typeof resetChrome>;
/** Who liveworkspace.app says is signed in: an account's id, null for a guest, or `down` for no answer. */
let who: string | null | 'down';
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
