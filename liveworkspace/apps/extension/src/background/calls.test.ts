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

  it('reports calls that started since the last look, none on the first', async () => {
    const calls = createCalls();
    expect(await calls.fresh([call('a')])).toEqual([]);
    expect(await calls.fresh([call('a'), call('b')])).toEqual([call('b')]);
    expect(await calls.fresh([call('b')])).toEqual([]);
  });
});
