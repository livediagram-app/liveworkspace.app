import { afterEach, describe, expect, it, vi } from 'vitest';
import { withLock } from './page-locks';

// Each product's docs/specs/006-*/offline-mode.md "Edits made while it moves": every save of an item at once, or one move
// of it alone, in the order they asked.

const held = () => {
  let free!: () => void;
  const until = new Promise<void>((resolve) => (free = resolve));
  return { until, free };
};
const turn = () => new Promise((resolve) => setTimeout(resolve, 0));
const shared = { mode: 'shared' } as const;
const alone = { mode: 'exclusive' } as const;

afterEach(() => vi.unstubAllGlobals());

describe('locks within this page', () => {
  it('lets every save in together, and a move only once they are out', async () => {
    const order: string[] = [];
    const [a, b] = [held(), held()];
    const saves = [a, b].map((h, i) =>
      withLock('x', shared, async () => {
        order.push(`save ${i}`);
        await h.until;
      }),
    );
    const move = withLock('x', alone, async () => void order.push('move'));
    // Asked after the move, so it goes after it.
    const late = withLock('x', shared, async () => void order.push('late'));
    await turn();
    expect(order).toEqual(['save 0', 'save 1']);
    a.free();
    await turn();
    expect(order).toHaveLength(2);
    b.free();
    await Promise.all([...saves, move, late]);
    expect(order).toEqual(['save 0', 'save 1', 'move', 'late']);
  });

  it('answers null at once where it only wants a free one, and lets go after a failure', async () => {
    const h = held();
    const first = withLock('x', alone, () => h.until);
    expect(await withLock('x', { ...alone, ifFree: true }, async () => 'ran')).toBeNull();
    h.free();
    await first;
    await expect(
      withLock('x', alone, async () => {
        throw new Error('save failed');
      }),
    ).rejects.toThrow('save failed');
    expect(await withLock('x', { ...alone, ifFree: true }, async () => 'ran')).toBe('ran');
  });

  it('gives up waiting, and those behind it go on', async () => {
    const h = held();
    const save = withLock('x', shared, () => h.until);
    const waited = new AbortController();
    const move = withLock('x', { ...alone, signal: waited.signal }, async () => 'moved');
    const behind = withLock('x', shared, async () => 'saved');
    waited.abort(new Error('waited enough'));
    await expect(move).rejects.toThrow('waited enough');
    expect(await behind).toBe('saved');
    h.free();
    await save;
  });

  it('does not give up what has begun', async () => {
    const h = held();
    const first = withLock('x', alone, async () => {});
    const waited = new AbortController();
    const second = withLock('x', { ...alone, signal: waited.signal }, () => h.until);
    await first;
    await turn();
    waited.abort();
    expect(await withLock('x', { ...alone, ifFree: true }, async () => 'ran')).toBeNull();
    h.free();
    await second;
  });

  it('holds where there is no browser at all', async () => {
    vi.stubGlobal('navigator', undefined);
    expect(await withLock('x', alone, async () => 'ran')).toBe('ran');
  });

  it('keeps each name to itself', async () => {
    const h = held();
    const other = withLock('y', alone, () => h.until);
    expect(await withLock('x', alone, async () => 'ran')).toBe('ran');
    h.free();
    await other;
  });
});

describe("the browser's own locks", () => {
  type Options = { mode: string; ifAvailable?: boolean; signal?: AbortSignal };
  const browser = (
    request: (name: string, o: Options, run: (lock: object | null) => unknown) => unknown,
  ) => vi.stubGlobal('navigator', { locks: { request } });

  it('asks for the lock as it was asked', async () => {
    const asked: [string, string, boolean | undefined][] = [];
    browser(async (name, o, run) => {
      asked.push([name, o.mode, o.ifAvailable]);
      return run(o.ifAvailable ? null : {});
    });
    expect(await withLock('x', shared, async () => 'ran')).toBe('ran');
    expect(await withLock('x', { ...alone, ifFree: true }, async () => 'ran')).toBeNull();
    expect(asked).toEqual([
      ['x', 'shared', undefined],
      ['x', 'exclusive', true],
    ]);
  });

  it('gives up waiting when told to', async () => {
    browser(
      (_name, o) =>
        new Promise((_resolve, reject) =>
          o.signal!.addEventListener('abort', () => reject(new Error('aborted'))),
        ),
    );
    const waited = new AbortController();
    const move = withLock('x', { ...alone, signal: waited.signal }, async () => 'ran');
    waited.abort();
    await expect(move).rejects.toThrow('aborted');
  });

  it("uses the page's own where the browser refuses it, never for work that failed", async () => {
    browser(() => Promise.reject(new DOMException('no', 'SecurityError')));
    expect(await withLock('x', shared, async () => 'ran')).toBe('ran');
    browser(async (_name, _o, run) => run({}));
    const save = vi.fn(async () => {
      throw new Error('save failed');
    });
    await expect(withLock('x', shared, save)).rejects.toThrow('save failed');
    expect(save).toHaveBeenCalledTimes(1);
  });
});
