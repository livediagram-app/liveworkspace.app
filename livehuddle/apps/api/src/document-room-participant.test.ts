import { describeParticipantWrites } from '@liveworkspace/api-core/testing/room-participant-suite';
import {
  frames,
  ME,
  ops,
  participantRoom,
  send,
  sticky,
  storedElements,
  tabStore,
  wsOf,
} from '@liveworkspace/api-core/testing/room-participant-kit';
import { afterEach, describe, expect, it, vi } from 'vitest';

// A Participant in the room (docs/specs/013-workspace/share-roles.md "Integrity"): content ops go through the
// participant content rule against what D1 holds and only the rule's result reaches anyone; dots and comment
// reactions relay like an Editor's and reach D1 without one; everything else from a Participant is dropped.

vi.mock('./db', async (original) =>
  (await import('@liveworkspace/api-core/testing/room-participant-kit')).withTabStore(
    await original<typeof import('./db')>(),
  ),
);

import { DocumentRoom } from './document-room/document-room';
import { ANSWERS_FLUSH_MS } from './room-participant';

const participant = {
  item: 'document',
  makeRoom: (state: DurableObjectState, env: never) => new DocumentRoom(state, env),
  shape: 'signpost',
};

describeParticipantWrites({ ...participant, writesWords: false });

const { newRoom, shape } = participantRoom(participant);

afterEach(() => {
  vi.useRealTimers();
});

// docs/specs/013-workspace/share-roles.md "A Participant walks": a Participant adds and writes nothing; it changes an
// element only through a piece's own field, a Notice Board's notes it signs.
const note = { id: 'n1', text: 'Hello', author: 'Sam', by: ME, at: 1 };
const board = (extra: Record<string, unknown> = {}) => ({
  ...shape('board'),
  shape: 'notice-board',
  ...extra,
});
const withBoard = () => {
  tabStore.data = JSON.stringify({ elements: [shape('col'), sticky('ed'), board()] });
};

describe('DocumentRoom: a Participant changes only a piece', () => {
  it("refuses an added sticky: nothing written, the sender's copy taken back", async () => {
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const part = join('P', 'participate', ME);
    await send(room, part, {
      kind: 'el',
      tabId: 't1',
      op: { kind: 'add', element: sticky('n'), at: 2 },
    });
    expect(tabStore.writes).toBe(0);
    expect(storedElements()).toHaveLength(2);
    expect(ops(editor)).toEqual([]);
    expect(ops(part)).toEqual([
      {
        kind: 'op',
        from: 'system',
        op: { kind: 'el', tabId: 't1', op: { kind: 'remove', id: 'n' } },
      },
    ]);
  });

  it('keeps a written label as stored: nothing written, nothing relayed', async () => {
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const part = join('P', 'participate', ME);
    const op = { kind: 'update', element: shape('col', { label: 'Start doing' }) };
    await send(room, part, { kind: 'el', tabId: 't1', op });
    expect(tabStore.writes).toBe(0);
    expect(storedElements()[0]).not.toHaveProperty('label', 'Start doing');
    expect(ops(editor)).toEqual([]);
  });

  it("relays a board's pinned note only, from the Participant, and answers its cursor", async () => {
    withBoard();
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const part = join('P', 'participate', ME);
    const op = { kind: 'update', element: board({ noticeNotes: [note] }) };
    await send(room, part, { kind: 'el', tabId: 't1', op }, 7);
    expect(storedElements()[2]).toMatchObject({ noticeNotes: [note] });
    expect(ops(editor)).toEqual([
      expect.objectContaining({
        from: 'P',
        op: {
          kind: 'el',
          tabId: 't1',
          op: { kind: 'patch', id: 'board', set: { noticeNotes: [note] } },
        },
      }),
    ]);
    expect(ops(part)).toEqual([]);
    expect(frames(part)).toContainEqual(expect.objectContaining({ kind: 'cursor', ref: 7 }));
  });

  // The review's case: an Editor resized the board a moment ago and has not saved yet. The Participant's note must
  // reach everyone without the stored (older) size coming back with it.
  it('never sends the stored copy over live state: forbidden fields are simply not in the patch', async () => {
    withBoard();
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const part = join('P', 'participate', ME);
    const op = {
      kind: 'update',
      element: board({ noticeNotes: [note], label: 'New', width: 999 }),
    };
    await send(room, part, { kind: 'el', tabId: 't1', op });
    expect(storedElements()[2]).toMatchObject({ noticeNotes: [note], width: 100 });
    expect(storedElements()[2]).not.toHaveProperty('label', 'New');
    expect(ops(editor)[0]).toMatchObject({
      from: 'P',
      op: { op: { kind: 'patch', id: 'board', set: { noticeNotes: [note] } } },
    });
    expect(ops(part)).toEqual([]);
  });

  it("refuses to delete an Editor's sticky: nothing written, the sender gets it back", async () => {
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const part = join('P', 'participate', ME);
    await send(room, part, { kind: 'el', tabId: 't1', op: { kind: 'remove', id: 'ed' } }, 8);
    expect(tabStore.writes).toBe(0);
    expect(ops(editor)).toEqual([]);
    expect(ops(part)).toEqual([
      {
        kind: 'op',
        from: 'system',
        op: { kind: 'el', tabId: 't1', op: { kind: 'add', element: sticky('ed'), at: 1 } },
      },
    ]);
    // Answered, so the sender's save is done with it.
    expect(frames(part)).toContainEqual(expect.objectContaining({ kind: 'cursor', ref: 8 }));
  });

  it('re-hydrates the sender when the tab is gone', async () => {
    const { room, join } = newRoom();
    const part = join('P', 'participate', ME);
    tabStore.data = null;
    await send(room, part, {
      kind: 'el',
      tabId: 't1',
      op: { kind: 'add', element: sticky('n'), at: 0 },
    });
    expect(frames(part)).toContainEqual(expect.objectContaining({ kind: 'catchup', resync: true }));
  });

  it('drops structure from a Participant: tabs, metadata, ticks, board changes', async () => {
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const part = join('P', 'participate', ME);
    for (const op of [
      { kind: 'tab', tabId: 't1', tab: { id: 't1', name: 'x', elements: [] } },
      { kind: 'tab-meta', tabId: 't1', patch: { locked: true } },
      {
        kind: 'el-delta',
        tabId: 't1',
        elementId: 'col',
        delta: { kind: 'check', index: 0, text: 'a', done: true },
      },
      { kind: 'drag-preview', tabId: 't1', ids: ['col'] },
    ]) {
      await send(room, part, op);
    }
    expect(ops(editor)).toEqual([]);
    expect(tabStore.writes).toBe(0);
  });

  it('lets an Editor relay content as before, with no write by the room', async () => {
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const part = join('P', 'participate', ME);
    const op = { kind: 'el', tabId: 't1', op: { kind: 'remove', id: 'ed' } };
    await send(room, editor, op);
    expect(ops(part)).toEqual([expect.objectContaining({ from: 'E', op })]);
    expect(tabStore.writes).toBe(0);
  });

  it('drops every content op and answer from a Viewer', async () => {
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const viewer = join('V', 'view');
    await send(room, viewer, {
      kind: 'el',
      tabId: 't1',
      op: { kind: 'add', element: sticky('n'), at: 0 },
    });
    await send(room, viewer, { kind: 'vote', tabId: 't1', elementId: 'ed', voter: 'V', delta: 1 });
    expect(ops(editor)).toEqual([]);
    expect(tabStore.writes).toBe(0);
  });
});

describe("DocumentRoom: a Participant's answers", () => {
  // docs/specs/002-project-scope/not-in-livehuddle.md "The Vote": an old client's dot reaches nobody and writes nothing.
  it("drops an old client's dot, from a Participant or an Editor", async () => {
    vi.useFakeTimers();
    tabStore.data = JSON.stringify({ elements: [sticky('ed')] });
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const part = join('P', 'participate', ME);
    const viewer = join('V', 'view');
    const dot = { kind: 'vote', tabId: 't1', elementId: 'ed', delta: 1, round: 'r1' };
    room.webSocketMessage(
      wsOf(part),
      JSON.stringify({ kind: 'op', op: { ...dot, voter: 'key-P' } }),
    );
    room.webSocketMessage(
      wsOf(editor),
      JSON.stringify({ kind: 'op', op: { ...dot, voter: 'key-E' } }),
    );
    expect(ops(viewer)).toEqual([]);
    expect(ops(editor)).toEqual([]);
    await vi.advanceTimersByTimeAsync(ANSWERS_FLUSH_MS);
    expect(tabStore.writes).toBe(0);
  });
});
