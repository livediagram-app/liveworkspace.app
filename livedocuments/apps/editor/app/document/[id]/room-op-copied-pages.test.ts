import { describe, expect, it, vi } from 'vitest';
import type { RoomOp } from '@livedocuments/api-schema';
import type { PresenceCoalescer } from '@liveworkspace/workbench/lib/presence-coalescer';
import { receiveRoomOp } from './room-op-receive';
import { createRemoteOpJournal } from './save-baseline';
import type { RoomConnectionOptions } from './useRoomConnection.types';

// Slide pages the api copied (docs/specs/007-editor/pages-mode.md "Slides"): the open deck hears of them before the
// pages land, so a hidden slide's copy is hidden at once. Only the api's own word is taken.
const copiedPages = [{ from: { tabId: 't1', pageId: 'a' }, to: { tabId: 't1', pageId: 'b' } }];

describe('copied pages from the room', () => {
  const receive = (from: string, op: RoomOp) => {
    const calls: string[] = [];
    const receiveCopiedPages = vi.fn(() => void calls.push('copied'));
    const opts = {
      markSeen: vi.fn(),
      loadedTabIdsRef: { current: new Set(['t1']) },
      saveBaseline: {
        tabs: { current: [] },
        name: { current: '' },
        journal: { current: createRemoteOpJournal() },
      },
      applyRemoteOp: () => void calls.push('applied'),
      receiveChangeset: () => void calls.push('applied'),
      countAppliedOp: vi.fn(),
      receiveCopiedPages,
    } as unknown as RoomConnectionOptions;
    receiveRoomOp(from, op, {} as PresenceCoalescer, opts, { current: new Map() });
    return { calls, receiveCopiedPages };
  };
  const meta: RoomOp = { kind: 'tab-meta', tabId: 't1', patch: {}, copiedPages };
  const changeset = { kind: 'changeset', tabId: 't2', copiedPages } as unknown as RoomOp;

  it.each([
    ['an agent\u2019s duplicate', meta],
    ['a version\u2019s Make a Copy', changeset],
  ])('reach the deck before the pages: %s', (_what, op) => {
    const { calls, receiveCopiedPages } = receive('system', op);
    expect(receiveCopiedPages).toHaveBeenCalledWith(copiedPages);
    expect(calls).toEqual(['copied', 'applied']);
  });

  it('are ignored from another editor', () => {
    expect(receive('peer', meta).receiveCopiedPages).not.toHaveBeenCalled();
  });
});
