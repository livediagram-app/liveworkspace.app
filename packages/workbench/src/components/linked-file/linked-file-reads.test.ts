// @vitest-environment jsdom
// Each reader's own access to a linked file (linked-files.md "Each reader's own access", "Coming back").
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexError, type Item } from '@liveworkspace/index-client';
import {
  createLinkedFileReads,
  LINKED_RECHECK_MS,
  LINKED_RETRY_MAX_MS,
  LINKED_RETRY_MS,
} from './linked-file-reads';

vi.mock('../../lib/index-client', () => ({ indexClient: { lookupItems: vi.fn() } }));

const item = (id: string, more: Partial<Item> = {}): Item =>
  ({
    id,
    app: 'liveworkspace',
    kind: 'file',
    title: `${id}.pdf`,
    updatedAt: 1,
    createdAt: 1,
    trashedAt: null,
    archivedAt: null,
    access: 'view',
    summary: { file: { size: 10, group: 'pdf', pages: 2, thumb: 5 } },
    ...more,
  }) as unknown as Item;

const settle = () => vi.advanceTimersByTimeAsync(0);
const comeBack = () => window.dispatchEvent(new Event('focus'));

beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
afterEach(() => vi.useRealTimers());

describe('the files on a page', () => {
  it('are asked for in one request, each told only of its own', async () => {
    const lookup = vi.fn(async (ids: readonly string[]) => ({
      items: ids.filter((id) => id !== 'b').map((id) => item(id)),
    }));
    const reads = createLinkedFileReads(lookup);
    const [a, b] = [vi.fn(), vi.fn()];
    const stops = [reads.watch('a', a), reads.watch('b', b), reads.watch('a', vi.fn())];
    expect(reads.get('a')).toEqual({ status: 'loading' });
    await settle();
    expect(lookup.mock.calls).toEqual([[['a', 'b']]]);
    expect(reads.get('a')).toMatchObject({ status: 'here', file: { pages: 2 } });
    // Left out of the answer: not this reader's, or not there. Never told which.
    expect(reads.get('b')).toEqual({ status: 'gone' });
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    stops.forEach((stop) => stop());
  });

  it('splits a page of very many, and never asks for a link that names none', async () => {
    const lookup = vi.fn(async (ids: readonly string[]) => ({ items: ids.map((id) => item(id)) }));
    const reads = createLinkedFileReads(lookup);
    for (let i = 0; i < 250; i++) reads.watch(`f${i}`, () => {});
    reads.watch('none', () => {});
    await settle();
    expect(lookup.mock.calls.map(([ids]) => ids.length)).toEqual([200, 50]);
    expect(reads.get('none')).toEqual({ status: 'gone' });
    expect(createLinkedFileReads(lookup).get('none')).toEqual({ status: 'gone' });
  });

  it.each([
    ['in the Trash', item('a', { trashedAt: 5 })],
    ['archived', item('a', { archivedAt: 5 })],
    ['not a file at all', item('a', { kind: 'diagram' as Item['kind'] })],
  ])('%s is gone', async (_, answer) => {
    const reads = createLinkedFileReads(async () => ({ items: [answer] }));
    reads.watch('a', () => {});
    await settle();
    expect(reads.get('a')).toEqual({ status: 'gone' });
  });

  it('go and come back as the file does, when the reader returns', async () => {
    let answer = [item('a')];
    const reads = createLinkedFileReads(async () => ({ items: answer }));
    const heard = vi.fn();
    reads.watch('a', heard);
    await settle();
    answer = [];
    vi.setSystemTime(1_010_000);
    comeBack();
    await settle();
    expect(reads.get('a').status).toBe('gone');
    answer = [item('a', { title: 'Renamed.pdf' })];
    vi.setSystemTime(1_020_000);
    comeBack();
    comeBack();
    await settle();
    expect(reads.get('a')).toMatchObject({ status: 'here', item: { title: 'Renamed.pdf' } });
    expect(heard).toHaveBeenCalledTimes(3);
    // The same answer again is no news.
    vi.setSystemTime(1_030_000);
    comeBack();
    await settle();
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('are looked at again while the page is in view, and not once they have left it', async () => {
    const lookup = vi.fn(async () => ({ items: [item('a')] }));
    const reads = createLinkedFileReads(lookup);
    const stop = reads.watch('a', () => {});
    await settle();
    await vi.advanceTimersByTimeAsync(LINKED_RECHECK_MS);
    expect(lookup).toHaveBeenCalledTimes(2);
    stop();
    await vi.advanceTimersByTimeAsync(LINKED_RECHECK_MS * 3);
    comeBack();
    await settle();
    expect(lookup).toHaveBeenCalledTimes(2);
  });
});

describe('no answer', () => {
  it('is not gone: it keeps asking, further apart each time', async () => {
    const lookup = vi.fn(async (): Promise<{ items: Item[] }> => {
      throw new TypeError('offline');
    });
    const reads = createLinkedFileReads(lookup);
    reads.watch('a', () => {});
    await settle();
    expect(reads.get('a')).toEqual({ status: 'loading' });
    let wait = LINKED_RETRY_MS;
    for (let n = 2; n < 9; n++) {
      await vi.advanceTimersByTimeAsync(wait - 1);
      expect(lookup).toHaveBeenCalledTimes(n - 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(lookup).toHaveBeenCalledTimes(n);
      wait = Math.min(wait * 2, LINKED_RETRY_MAX_MS);
    }
    lookup.mockResolvedValue({ items: [item('a')] });
    await vi.advanceTimersByTimeAsync(LINKED_RETRY_MAX_MS);
    expect(reads.get('a').status).toBe('here');
  });

  it.each([500, 503, 429])('keeps what is drawn on %i', async (status) => {
    const lookup = vi.fn(async () => ({ items: [item('a')] }));
    const reads = createLinkedFileReads(lookup);
    reads.watch('a', () => {});
    await settle();
    lookup.mockRejectedValueOnce(new IndexError(status, 'index_unavailable'));
    await reads.lookAgain('a');
    expect(reads.get('a').status).toBe('here');
  });

  it.each([401, 403])('is gone for a reader the index takes no token from (%i)', async (status) => {
    const reads = createLinkedFileReads(async () => {
      throw new IndexError(status, 'unauthorized');
    });
    reads.watch('a', () => {});
    await settle();
    expect(reads.get('a')).toEqual({ status: 'gone' });
  });
});

it('a file just chosen is known with no ask of its own', async () => {
  const lookup = vi.fn(async () => ({ items: [] as Item[] }));
  const reads = createLinkedFileReads(lookup);
  reads.know(item('a'));
  expect(reads.get('a').status).toBe('here');
  expect(lookup).not.toHaveBeenCalled();
  expect((await reads.read('a')).status).toBe('gone');
});
