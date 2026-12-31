import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  frames,
  ME,
  ops,
  participantRoom,
  send,
  settle,
  sticky,
  storedElements,
  tabStore,
  wsOf,
} from './room-participant-kit';

/** An add at the third place, whatever else it carries. */
const added: unknown = expect.objectContaining({ kind: 'add', at: 2 });

type RoomBinding = Parameters<typeof participantRoom>[0];

// A Participant in the room (docs/specs/013-workspace/share-roles.md "Integrity"): content ops go through the
// participant content rule against what is stored and only the rule's result reaches anyone, answers relay like an
// Editor's and are written without one, and everything else from a Participant is dropped.

/** For the products whose Participants add elements and change their own (livediagram, livedesign, livesites and
 *  liveplanner). */
export function describeParticipantAdds(
  f: RoomBinding & {
    /** Ops only this product has: structure a Participant may not send, and content an Editor may. */
    structure: object[];
    editorOps: object[];
    /** Whether an add already stamped with its adder stays away from its sender. livesites' room sends it back, as it
     *  does an add it stamped itself. */
    keepsStampedAdds: boolean;
    /** How long the room holds a Participant's dots before it writes them, for a product with votes. */
    answersFlushMs: number | null;
  },
): void {
  describe('a Participant adds and writes', () => {
    const { newRoom, shape } = participantRoom(f);
    afterEach(() => {
      vi.useRealTimers();
    });

    it('stores an added sticky stamped with its adder, and everyone takes the stored copy', async () => {
      const { room, join } = newRoom();
      const editor = join('E', 'edit');
      const part = join('P', 'participate', ME);
      await send(room, part, {
        kind: 'el',
        tabId: 't1',
        op: { kind: 'add', element: sticky('n'), at: 2 },
      });
      expect(storedElements()[2]).toMatchObject({ id: 'n', addedBy: ME });
      for (const s of [editor, part]) {
        expect(ops(s)).toEqual([
          expect.objectContaining({
            from: 'system',
            op: { kind: 'el', tabId: 't1', op: added },
          }),
        ]);
      }
    });

    // Its undo keeps what comes from someone else, so its own add must not come back as that.
    it.runIf(f.keepsStampedAdds)(
      'never sends an add already stamped back to its sender, even one whose place was clamped',
      async () => {
        const { room, join } = newRoom();
        const editor = join('E', 'edit');
        const part = join('P', 'participate', ME);
        // Two elements are stored: someone deleted others since the Participant last heard.
        await send(room, part, {
          kind: 'el',
          tabId: 't1',
          op: { kind: 'add', element: sticky('n', { addedBy: ME }), at: 9 },
        });
        expect(storedElements()[2]).toMatchObject({ id: 'n', addedBy: ME });
        expect(ops(part)).toEqual([]);
        expect(ops(editor)).toEqual([
          expect.objectContaining({
            from: 'P',
            op: { kind: 'el', tabId: 't1', op: added },
          }),
        ]);
      },
    );

    it('relays only the fields it changed, from the Participant, and answers its cursor', async () => {
      const { room, join } = newRoom();
      const editor = join('E', 'edit');
      const part = join('P', 'participate', ME);
      const op = { kind: 'update', element: shape('col', { label: 'Start doing' }) };
      await send(room, part, { kind: 'el', tabId: 't1', op }, 7);
      expect(storedElements()[0]).toMatchObject({ label: 'Start doing' });
      expect(ops(editor)).toEqual([
        expect.objectContaining({
          from: 'P',
          op: {
            kind: 'el',
            tabId: 't1',
            op: { kind: 'patch', id: 'col', set: { label: 'Start doing' } },
          },
        }),
      ]);
      expect(ops(part)).toEqual([]);
      expect(frames(part)).toContainEqual(expect.objectContaining({ kind: 'cursor', ref: 7 }));
    });

    // The review's case: an Editor resized the shape a moment ago and has not saved yet. The Participant's label
    // must reach everyone without the stored (older) size coming back with it.
    it('never sends the stored copy over live state: forbidden fields are simply not in the patch', async () => {
      const { room, join } = newRoom();
      const editor = join('E', 'edit');
      const part = join('P', 'participate', ME);
      const op = { kind: 'update', element: shape('col', { label: 'New', width: 999 }) };
      await send(room, part, { kind: 'el', tabId: 't1', op });
      expect(storedElements()[0]).toMatchObject({ label: 'New', width: 100 });
      expect(ops(editor)[0]).toMatchObject({
        from: 'P',
        op: { op: { kind: 'patch', id: 'col', set: { label: 'New' } } },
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
      expect(frames(part)).toContainEqual(
        expect.objectContaining({ kind: 'catchup', resync: true }),
      );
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
        ...f.structure,
        { kind: 'drag-preview', tabId: 't1', ids: ['col'] },
      ]) {
        await send(room, part, op);
      }
      expect(ops(editor)).toEqual([]);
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
      await send(room, viewer, {
        kind: 'vote',
        tabId: 't1',
        elementId: 'ed',
        voter: 'V',
        delta: 1,
      });
      expect(ops(editor)).toEqual([]);
      expect(tabStore.writes).toBe(0);
    });

    it('lets an Editor relay content as before, with no write by the room', async () => {
      const { room, join } = newRoom();
      const editor = join('E', 'edit');
      const part = join('P', 'participate', ME);
      const sent = [{ kind: 'el', tabId: 't1', op: { kind: 'remove', id: 'ed' } }, ...f.editorOps];
      for (const op of sent) await send(room, editor, op);
      expect(ops(part)).toEqual(
        sent.map((op): unknown => expect.objectContaining({ from: 'E', op })),
      );
      expect(tabStore.writes).toBe(0);
    });

    describe.runIf(f.answersFlushMs !== null)("a Participant's answers", () => {
      it('relays a dot like an Editor and writes it to the tab without one', async () => {
        vi.useFakeTimers();
        tabStore.data = JSON.stringify({
          elements: [sticky('ed')],
          vote: { active: true, revealed: false, votesPerPerson: 3, votes: {}, round: 'r1' },
        });
        const { room, join } = newRoom();
        const editor = join('E', 'edit');
        const part = join('P', 'participate', ME);
        const dot = {
          kind: 'vote',
          tabId: 't1',
          elementId: 'ed',
          voter: 'key-P',
          delta: 1,
          round: 'r1',
        };
        // A dot in someone else's name goes nowhere.
        const forged = { ...dot, voter: 'key-E' };
        void room.webSocketMessage(wsOf(part), JSON.stringify({ kind: 'op', op: forged }));
        void room.webSocketMessage(wsOf(part), JSON.stringify({ kind: 'op', op: dot }));
        expect(ops(editor)).toEqual([expect.objectContaining({ from: 'P', op: dot })]);
        expect(tabStore.writes).toBe(0);
        await vi.advanceTimersByTimeAsync(f.answersFlushMs!);
        expect(JSON.parse(tabStore.data)).toHaveProperty('vote.votes', { ed: ['key-P'] });
      });
    });
  });
}

/** For every product whose room checks a Participant's change against the stored tab. liveknowledge's Participant writes
 *  as an Editor. */
export function describeParticipantWrites(
  f: RoomBinding & {
    /** Whether a Participant's change to an element's words is kept. livehuddle's changes only a piece's notes, so
     *  each of the burst is answered and none is written. */
    writesWords: boolean;
  },
): void {
  describe('a Participant against the stored tab', () => {
    const { newRoom } = participantRoom(f);

    it('re-hydrates the sender when the element is not saved yet', async () => {
      const { room, join } = newRoom();
      const part = join('P', 'participate', ME);
      await send(room, part, {
        kind: 'el',
        tabId: 't1',
        op: { kind: 'update', element: sticky('unsaved') },
      });
      expect(frames(part)).toContainEqual(
        expect.objectContaining({ kind: 'catchup', resync: true }),
      );
    });

    // "A page that closes sends everything still unsaved at once": the whole change arrives in one tick.
    it('takes every one of 400 changes sent at once, and answers each', async () => {
      const { room, join } = newRoom();
      const part = join('P', 'participate', ME);
      const ids = Array.from({ length: 400 }, (_, i) => `n${i}`);
      tabStore.data = JSON.stringify({ elements: ids.map((id) => sticky(id, { addedBy: ME })) });
      ids.forEach((id, i) => {
        const element = sticky(id, { label: `moved ${id}`, addedBy: ME });
        const op = { kind: 'el', tabId: 't1', op: { kind: 'update', element } };
        void room.webSocketMessage(wsOf(part), JSON.stringify({ kind: 'op', op, ref: i + 1 }));
      });
      await settle();
      await settle();
      if (f.writesWords)
        expect(storedElements().map((e) => e.label)).toEqual(ids.map((id) => `moved ${id}`));
      const answered = frames(part).flatMap((f) => (f.kind === 'cursor' && f.ref ? [f.ref] : []));
      expect(answered).toEqual(ids.map((_, i) => i + 1));
      // Drained together, never a write each.
      expect(tabStore.writes).toBeLessThanOrEqual(2);
    });
  });
}
