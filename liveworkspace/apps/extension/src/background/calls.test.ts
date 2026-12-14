import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetChrome } from '../test/setup';
import { createCalls } from './calls';

const call = (itemId: string) => ({
  itemId,
  app: 'livehuddle' as const,
  title: itemId,
  people: 1,
  names: ['Lee'],
  link: `l/${itemId}`,
});

let chromeStub: ReturnType<typeof resetChrome>;
beforeEach(() => {
  chromeStub = resetChrome();
});

describe('calls', () => {
  it('knows a call window is open until it closes, telling listeners', () => {
    const calls = createCalls();
    const seen = vi.fn();
    calls.onChange(seen);
    expect(calls.inCall()).toBe(false);
    calls.opened(7);
    expect(calls.inCall()).toBe(true);
    chromeStub.windows.onRemoved.fire(99);
    expect(calls.inCall()).toBe(true);
    chromeStub.windows.onRemoved.fire(7);
    expect(calls.inCall()).toBe(false);
    expect(seen.mock.calls).toEqual([[true], [false]]);
  });

  // MV3 stops an idle service worker within a minute; the next one must still know the call window is open, or the
  // badge falls back from green while the person is in the call (extension.md "Toolbar popup").
  it('remembers an open call window across a restart of the background, and forgets a closed one', async () => {
    const before = createCalls();
    before.opened(7);
    before.opened(8);
    await vi.waitFor(async () =>
      expect((await chrome.storage.session.get('callWindows')).callWindows).toEqual([7, 8]),
    );
    // Window 8 closed while no background ran.
    (chromeStub.windows as unknown as { get: unknown }).get = vi.fn(async (id: number) => {
      if (id === 8) throw new Error('No window with id: 8.');
      return { id };
    });
    const after = createCalls();
    const seen = vi.fn();
    after.onChange(seen);
    await vi.waitFor(() => expect(after.inCall()).toBe(true));
    expect(seen).toHaveBeenCalledWith(true);
    chromeStub.windows.onRemoved.fire(7);
    expect(after.inCall()).toBe(false);
    await vi.waitFor(async () =>
      expect((await chrome.storage.session.get('callWindows')).callWindows).toEqual([]),
    );
  });

  it('reports calls that started since the last look, none on the first', async () => {
    const calls = createCalls();
    expect(await calls.fresh([call('a')])).toEqual([]);
    expect(await calls.fresh([call('a'), call('b')])).toEqual([call('b')]);
    expect(await calls.fresh([call('b')])).toEqual([]);
  });
});
