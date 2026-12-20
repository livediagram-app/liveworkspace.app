// The read state on screen (inbox-reading.md "Read and unread"): the index's, with this page's marks laid over it.
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useInboxReadMarks, withMarks } from './inbox-read-state';

describe('withMarks', () => {
  const index = { before: 5, at: { a: 10, b: 0 } };

  it('is the index’s own with no marks, and a guest’s marks alone without one', () => {
    const none = { at: new Map<string, number>(), before: null };
    expect(withMarks(index, none)).toBe(index);
    expect(withMarks(undefined, none)).toBeUndefined();
    expect(withMarks(undefined, { at: new Map([['a', 3]]), before: null })).toEqual({
      before: 0,
      at: { a: 3 },
    });
  });

  it('lays read and unread over the index’s, the page’s mark winning', () => {
    expect(
      withMarks(index, {
        at: new Map([
          ['a', 0],
          ['c', 7],
        ]),
        before: null,
      }),
    ).toEqual({
      before: 5,
      at: { a: 0, b: 0, c: 7 },
    });
  });

  it('sets aside every entry the index had before a Mark All Read here, keeping marks after it', () => {
    expect(withMarks(index, { at: new Map([['c', 0]]), before: 50 })).toEqual({
      before: 50,
      at: { c: 0 },
    });
  });
});

// inbox-reading.md "Read and unread": a failed send keeps the change on this page and is tried again with the next
// change, so a row read on a flaky connection neither flips back to unread at the next read nor stays unread on
// every other device.
describe('useInboxReadMarks', () => {
  it('keeps a failed mark over the next read and sends it again with the next change', async () => {
    const sent: unknown[] = [];
    let fail = true;
    const markInbox = vi.fn(async (change: unknown) => {
      sent.push(change);
      if (fail) throw new Error('offline');
    });
    const client = { markInbox } as never;
    const index = { before: 0, at: {} };
    const { result, rerender } = renderHook(
      ({ started }: { started: number }) => useInboxReadMarks(client, index, true, started),
      { initialProps: { started: 1 } },
    );
    act(() => result.current.markRead([{ key: 'a', at: 10 }]));
    await waitFor(() => expect(markInbox).toHaveBeenCalledTimes(1));
    // The send failed; a read that started after it answers without the mark.
    await new Promise((r) => setTimeout(r, 5));
    rerender({ started: Date.now() + 1 });
    expect(result.current.read?.at).toEqual({ a: 10 });
    // The next change carries the failed one with it.
    fail = false;
    act(() => result.current.markRead([{ key: 'b', at: 20 }]));
    await waitFor(() => expect(markInbox).toHaveBeenCalledTimes(3));
    expect(sent.slice(1)).toEqual([
      { read: [{ key: 'a', at: 10 }] },
      { read: [{ key: 'b', at: 20 }] },
    ]);
  });

  // The index keeps the last change it is given (Undo deletes the row a Done set), so a Done then Undo must reach it
  // in that order even when the first send is slower than the second.
  it('sends each change only after the one before it has landed', async () => {
    const landed: unknown[] = [];
    const releases: (() => void)[] = [];
    const markInbox = vi.fn(
      (change: unknown) =>
        new Promise<void>((resolve) => {
          releases.push(() => {
            landed.push(change);
            resolve();
          });
        }),
    );
    const client = { markInbox } as never;
    const index = { before: 0, at: {} };
    const { result } = renderHook(() => useInboxReadMarks(client, index, true, 1));
    act(() => result.current.markDone([{ key: 'a', at: 10 }]));
    act(() => result.current.markUndone(['a']));
    await waitFor(() => expect(markInbox).toHaveBeenCalledTimes(1));
    // The Undo is not sent while the Done is still on its way.
    await new Promise((r) => setTimeout(r, 5));
    expect(markInbox).toHaveBeenCalledTimes(1);
    releases[0]!();
    await waitFor(() => expect(markInbox).toHaveBeenCalledTimes(2));
    releases[1]!();
    await waitFor(() => expect(landed).toHaveLength(2));
    expect(landed).toEqual([{ done: [{ key: 'a', at: 10 }] }, { undone: ['a'] }]);
  });
});
