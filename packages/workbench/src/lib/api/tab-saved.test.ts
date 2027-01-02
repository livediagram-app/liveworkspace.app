import { describe, expect, it, vi } from 'vitest';
import { ROOM_RELAY_MAX_CHARS } from '@liveworkspace/api-schema/tab-delta';
import {
  announceSaveAfterGap,
  announceTabSave,
  announceUnheardSave,
  opsNotIn,
  opsOfSave,
  opsWithinRelay,
  readSavedTab,
} from './tab-saved';

// A landed save announced to the room (each product's docs/specs/006-*/delta-saves.md "A peer's save moves the base
// copy"): the op when a copy is held, and nothing, never a throw, otherwise.

const DIGEST = 'b'.repeat(64);

describe('announceTabSave', () => {
  it('sends tab-saved with the revision and the held copy digest', async () => {
    const send = vi.fn();
    const digestOf = vi.fn(async () => DIGEST);
    await announceTabSave('t1', 7, () => ({ send }), digestOf);
    expect(digestOf).toHaveBeenCalledWith('t1', 7);
    expect(send).toHaveBeenCalledWith({
      kind: 'op',
      op: { kind: 'tab-saved', tabId: 't1', rev: 7, digest: DIGEST },
    });
  });

  it('sends nothing without a room, a held copy, or when the digest fails', async () => {
    const send = vi.fn();
    const digestOf = vi.fn(async () => DIGEST);
    await announceTabSave('t1', 7, () => null, digestOf);
    expect(digestOf).not.toHaveBeenCalled();
    await announceTabSave(
      't1',
      7,
      () => ({ send }),
      async () => null,
    );
    await expect(
      announceTabSave(
        't1',
        7,
        () => ({ send }),
        () => Promise.reject(new Error('no crypto')),
      ),
    ).resolves.toBeUndefined();
    expect(send).not.toHaveBeenCalled();
  });

  it('with refetch, sends it with the held digest, or the zero digest when none is held', async () => {
    const send = vi.fn();
    await announceTabSave(
      't1',
      7,
      () => ({ send }),
      async () => DIGEST,
      true,
    );
    await announceTabSave(
      't1',
      8,
      () => ({ send }),
      async () => null,
      true,
    );
    expect(send).toHaveBeenNthCalledWith(1, {
      kind: 'op',
      op: { kind: 'tab-saved', tabId: 't1', rev: 7, digest: DIGEST, refetch: true },
    });
    expect(send).toHaveBeenNthCalledWith(2, {
      kind: 'op',
      op: { kind: 'tab-saved', tabId: 't1', rev: 8, digest: '0'.repeat(64), refetch: true },
    });
  });
});

// delta-saves.md "A save nobody answered".
describe('announceUnheardSave', () => {
  it('has every peer read the tab again, and does nothing with no room', () => {
    const send = vi.fn();
    announceUnheardSave('t1', 9, { send });
    expect(send).toHaveBeenCalledWith({
      kind: 'op',
      op: { kind: 'tab-saved', tabId: 't1', rev: 9, digest: '0'.repeat(64), refetch: true },
    });
    expect(() => announceUnheardSave('t1', 9, null)).not.toThrow();
  });
});

// An op over the room's frame is kept out (the room would drop it unread) and the save asks for a refetch.
describe('opsWithinRelay', () => {
  it('keeps every op, and the same list, when all fit', () => {
    const ops = [{ kind: 'el' }, { kind: 'tab' }];
    expect(opsWithinRelay(ops)).toEqual({ ops, refetch: false });
    expect(opsWithinRelay(ops).ops).toBe(ops);
  });

  it('drops an op over the relay cap and asks for a refetch', () => {
    const small = { kind: 'el', text: 'a' };
    const big = { kind: 'tab', text: 'x'.repeat(ROOM_RELAY_MAX_CHARS) };
    expect(opsWithinRelay([small, big])).toEqual({ ops: [small], refetch: true });
  });
});

describe('a save and the revision it wrote', () => {
  it('is named by its ops, when it is known', () => {
    const ops = [{ kind: 'el' }, { kind: 'tab-meta' }];
    expect(opsOfSave(ops, 4)).toEqual(ops.map((op) => ({ ...op, savedRev: 4 })));
    expect(opsOfSave(ops, null)).toBe(ops);
  });

  it('leaves out of a read what the copy read holds', () => {
    const entries = [3, 4, 5, undefined].map((savedRev) => ({ op: { kind: 'el', savedRev } }));
    expect(opsNotIn(entries, 4)).toEqual(entries.slice(2));
  });

  it('is told as a tab to read again when it crossed a gap', () => {
    const send = vi.fn<(msg: { op: { rev: number; refetch?: true } }) => void>();
    announceSaveAfterGap('t1', 7, { send });
    announceSaveAfterGap('t1', undefined, { send });
    announceSaveAfterGap('t1', 7, null);
    expect(send.mock.calls.map(([msg]) => [msg.op.rev, msg.op.refetch])).toEqual([
      [7, true],
      [0, true],
    ]);
  });
});

// resync-without-reload.md "A save the room never heard of".
describe('readSavedTab', () => {
  it('reads an open tab at once, and the list once for all the others saved together', () => {
    vi.useFakeTimers();
    const read = vi.fn(async () => {});
    readSavedTab('open', true, read);
    expect(read.mock.calls).toEqual([[{ tabIds: ['open'] }]]);
    readSavedTab('a', false, read);
    readSavedTab('b', false, read);
    expect(read).toHaveBeenCalledTimes(1);
    vi.runAllTimers();
    expect(read.mock.calls.slice(1)).toEqual([[{ joined: true }]]);
    readSavedTab('c', false, read);
    vi.runAllTimers();
    expect(read).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });
});
