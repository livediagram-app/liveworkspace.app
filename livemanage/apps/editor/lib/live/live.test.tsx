// @vitest-environment jsdom
// A page that is told when something changed: how it listens, and how little it then reads.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSocket, look } from '@/test/live-sockets';

const net = vi.hoisted(() => ({
  ask: vi.fn<(url: string, init: RequestInit) => Promise<Response>>(),
  kept: new Set<string>(),
}));
vi.mock('../api/core', () => ({
  API_BASE: '/api',
  apiFetch: net.ask,
  apiHeaders: async () => ({ Authorization: 'Bearer sam' }),
}));
vi.mock('../offline/kept', () => ({ isKeptHere: async (id: string) => net.kept.has(id) }));
import { useLive, type LiveTo } from './useLive';

const MINUTE = 60_000;
const as = { who: { id: 'user_sam', name: 'Sam' } };
const ticket = () => Response.json({ path: '/live/space:team_1?t=sealed', lastsMs: 10 * MINUTE });
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers({ now: 1_800_000_000_000 });
  vi.spyOn(Math, 'random').mockReturnValue(0);
  FakeSocket.install();
  net.ask.mockReset().mockImplementation(async () => ticket());
  net.kept.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function listening(to: LiveTo | null = { space: 'team_1' }, asked = {}, have?: () => number) {
  const read = vi.fn();
  const hook = renderHook(() =>
    useLive(to, { ...as, ...asked }, { read, ...(have ? { have } : {}) }),
  );
  await pass(0);
  return { read, hearing: hook.result.current, unmount: hook.unmount };
}
const only = () => {
  expect(FakeSocket.open()).toHaveLength(1);
  return FakeSocket.open()[0]!;
};

describe('listening', () => {
  it('asks who it is for, and opens the address it is given', async () => {
    const { hearing } = await listening();
    const [url, init] = net.ask.mock.calls[0]!;
    expect([url, init.method, init.body]).toEqual(['/api/live', 'POST', '{"space":"team_1"}']);
    expect(only().url).toBe('ws://localhost:3000/api/live/space:team_1?t=sealed');
    expect(hearing.current).toBe(true);
  });
  it('carries a pass and its password, as a read does', async () => {
    await listening({ person: 'p1' }, { shareCode: 'CODE', password: 'pw' });
    const [url, init] = net.ask.mock.calls[0]!;
    const headers = new Headers(init.headers);
    expect([url, init.body, headers.get('X-Share-Code'), headers.get('X-Share-Password')]).toEqual([
      '/api/persons/p1/live',
      undefined,
      'CODE',
      'pw',
    ]);
  });
  it('asks nothing for nobody, with no account, or for someone kept in this browser', async () => {
    net.kept.add('p1');
    await listening(null);
    await listening({ space: 'personal' }, { who: { id: '', name: '' } });
    await listening({ person: 'p1' });
    expect(net.ask).not.toHaveBeenCalled();
    expect(FakeSocket.all).toEqual([]);
  });
  it('stops with the page', async () => {
    const { unmount, read } = await listening();
    const socket = only();
    unmount();
    expect(socket.readyState).toBe(3);
    socket.say('changed');
    await pass(20 * MINUTE);
    expect(read).not.toHaveBeenCalled();
    expect(net.ask).toHaveBeenCalledTimes(1);
  });
  it('reads soon after a change, and takes nothing else for one', async () => {
    const { read } = await listening();
    for (const other of ['pong', 'changed:', 'changed:x', '{"name":"Priya"}', 7]) only().say(other);
    await pass(2_000);
    expect(read).not.toHaveBeenCalled();
    only().say('changed');
    await pass(500);
    expect(read).toHaveBeenCalledTimes(1);
  });
  it('does not read its own save twice', async () => {
    let have = 50;
    const { read } = await listening({ person: 'p1' }, {}, () => have);
    only().say('changed:50');
    await pass(2_000);
    expect(read).not.toHaveBeenCalled();
    only().say('changed:60');
    await pass(2_000);
    expect(read).toHaveBeenCalledTimes(1);
    have = 60;
    // No save time: something a save time doesn't tell of, such as a rename in the Explorer.
    only().say('changed');
    await pass(5_000);
    expect(read).toHaveBeenCalledTimes(2);
  });
});

describe('many changes', () => {
  it('twenty together are one read, and twenty over twenty seconds a handful', async () => {
    const { read } = await listening();
    for (let n = 0; n < 20; n++) only().say('changed');
    await pass(1_000);
    expect(read).toHaveBeenCalledTimes(1);
    await pass(MINUTE);
    read.mockClear();
    for (let n = 0; n < 20; n++) {
      only().say('changed');
      await pass(1_000);
    }
    await pass(10_000);
    expect(read.mock.calls.length).toBeGreaterThan(1);
    expect(read.mock.calls.length).toBeLessThanOrEqual(9);
  });
  it('is never more than three seconds and a moment behind, however long they keep coming', async () => {
    const { read } = await listening();
    for (let n = 0; n < 30; n++) {
      only().say('changed');
      await pass(1_000);
    }
    read.mockClear();
    only().say('changed');
    await pass(3_500);
    expect(read).toHaveBeenCalled();
  });
  it('reads at once again after a quiet while', async () => {
    const { read } = await listening();
    for (const _ of [1, 2]) {
      only().say('changed');
      await pass(500);
      await pass(20_000);
    }
    expect(read).toHaveBeenCalledTimes(2);
  });
  it('waits out of sight, and reads once when looked at', async () => {
    const { read } = await listening();
    look('hidden');
    for (let n = 0; n < 5; n++) {
      only().say('changed');
      await pass(5_000);
    }
    expect(read).not.toHaveBeenCalled();
    look('visible');
    await pass(1_500);
    expect(read).toHaveBeenCalledTimes(1);
  });
});

describe('a connection that goes', () => {
  it('comes back by itself and catches up with what it is told as it opens', async () => {
    const { read, hearing } = await listening();
    only().drop();
    expect(hearing.current).toBe(false);
    await pass(1_000);
    expect(hearing.current).toBe(true);
    only().say('changed');
    await pass(500);
    expect(read).toHaveBeenCalledTimes(1);
  });
  it('is tried less and less often while nobody answers', async () => {
    await listening();
    net.ask.mockRejectedValue(new TypeError('no network'));
    only().drop();
    net.ask.mockClear();
    await pass(10 * MINUTE);
    expect(net.ask.mock.calls.length).toBeLessThan(28);
    net.ask.mockImplementation(async () => ticket());
    await pass(MINUTE);
    only();
  });
  it('is tried again when a socket never opens', async () => {
    FakeSocket.answers = false;
    await listening();
    expect(FakeSocket.open()).toEqual([]);
    FakeSocket.answers = true;
    await pass(2_000);
    only();
  });
  it('is found dead by a ping nobody answers, and left alone by one somebody does', async () => {
    const { hearing } = await listening();
    const first = only();
    await pass(30_000);
    expect(first.sent).toEqual(['ping']);
    await pass(15_000);
    expect(only()).toBe(first);
    FakeSocket.pongs = false;
    await pass(25_000);
    expect(first.readyState).toBe(3);
    await pass(1_000);
    expect(only()).not.toBe(first);
    expect(hearing.current).toBe(true);
  });
  it('is checked at once when the laptop wakes or the network is back', async () => {
    await listening();
    window.dispatchEvent(new Event('online'));
    expect(only().sent).toEqual(['ping']);
  });
  it('asks nothing while offline, and at once when back', async () => {
    await listening();
    const line = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    only().drop();
    net.ask.mockClear();
    await pass(5 * MINUTE);
    expect(net.ask).not.toHaveBeenCalled();
    line.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    await pass(0);
    only();
  });
});

describe('ten minutes', () => {
  it('opens a fresh socket before the old one goes quiet, and only then closes it', async () => {
    await listening();
    const first = only();
    await pass(8 * MINUTE);
    expect(only()).toBe(first);
    expect(net.ask).toHaveBeenCalledTimes(1);
    await pass(MINUTE);
    expect(net.ask).toHaveBeenCalledTimes(2);
    expect(only()).not.toBe(first);
  });
  it('out of sight it lets it go quiet, and opens another when looked at', async () => {
    await listening();
    look('hidden');
    await pass(30 * MINUTE);
    expect(net.ask).toHaveBeenCalledTimes(1);
    look('visible');
    await pass(0);
    expect(net.ask).toHaveBeenCalledTimes(2);
    only();
  });
});

describe('losing access', () => {
  it('ends the listening when the next ticket is refused, and has the page ask again', async () => {
    const { read, hearing } = await listening();
    net.ask.mockImplementation(async () => Response.json({ error: 'forbidden' }, { status: 403 }));
    await pass(9 * MINUTE + 1_000);
    expect(FakeSocket.open()).toEqual([]);
    expect(hearing.current).toBe(false);
    expect(read).toHaveBeenCalledTimes(1);
  });
  it('asks the page to read again when the server ends it, and seldom asks to listen once refused', async () => {
    const { read } = await listening();
    net.ask.mockClear().mockImplementation(async () => new Response('{}', { status: 404 }));
    only().drop(4005);
    await pass(2_000);
    expect(read).toHaveBeenCalledTimes(1);
    await pass(4 * MINUTE);
    expect(net.ask).toHaveBeenCalledTimes(1);
    net.ask.mockImplementation(async () => ticket());
    await pass(2 * MINUTE);
    only();
  });
});
