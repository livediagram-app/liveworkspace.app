import { describe, expect, it, vi } from 'vitest';

import {
  asWs,
  makeSocket,
  received,
  receivedOf,
  sendFrame,
  type FakeSocket,
  type FakeState,
  type RoomKit,
  type TestRoom,
} from './room-kit';

// The order an item's room gives its ops, what a reconnecting client catches up on, the ledger a save is merged with,
// and the changes the api hands the room.
export function describeRoomOrder<R extends TestRoom>(
  kit: RoomKit<R>,
  f: {
    /** What the room's ledger keeps of an element between saves. */
    ledgerKeeps: 'comments' | 'answers' | 'notes';
    shape: string;
  },
): void {
  const { store, newRoom, makeState, makeRoom, seat } = kit;
  const { ledgerKeeps, shape } = f;
  // An answer is one voter's, under the collab key the upgrade gave them; the other entries go by an id of their own.
  const ledgerKey = ledgerKeeps === 'answers' ? 'a'.repeat(32) : 'a';
  const ledgerDelta = {
    comments: (id: string) => ({
      kind: 'comment-add',
      comment: { id, text: 'x', createdAt: 1, authorName: 'E', authorColor: '#000' },
    }),
    answers: (participantId: string) => ({ kind: 'response', participantId, value: 'done', at: 1 }),
    notes: (noteId: string) => ({ kind: 'notice-unpin', noteId, by: 'e' }),
  }[ledgerKeeps];
  const Store = store[0]!.toUpperCase() + store.slice(1);
  describe(`${Store}Room op ordering + reconnect catch-up (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1)`, () => {
    // Drive an established edit-role session and expose helpers to push ops
    // and read the frames a peer receives.
    function editorAndPeer(room: R) {
      const editor = makeSocket();
      const peer = makeSocket();
      room.acceptSession(asWs(editor), 'edit');
      room.acceptSession(asWs(peer), 'edit');
      sendFrame(room, editor, {
        kind: 'hello',
        participant: { id: 'e', name: 'E', color: '#000' },
      });
      sendFrame(room, peer, { kind: 'hello', participant: { id: 'p', name: 'P', color: '#111' } });
      editor.sent.length = 0;
      peer.sent.length = 0;
      return { editor, peer };
    }

    const opFrames = (ws: FakeSocket) => receivedOf(ws, 'op');

    const lastCatchup = (ws: FakeSocket) => receivedOf(ws, 'catchup').at(-1)!;

    it('stamps a monotonic seq + epoch on mutation ops as it relays them', () => {
      const { room } = newRoom();
      const { editor, peer } = editorAndPeer(room);

      sendFrame(room, editor, {
        kind: 'op',
        op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
      });
      sendFrame(room, editor, {
        kind: 'op',
        op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'b' } },
      });

      const frames = opFrames(peer);
      expect(frames.map((f) => f.seq)).toEqual([1, 2]);
      expect(frames.map((f) => f.epoch)).toEqual([room.epoch, room.epoch]);
    });

    it('tells the sender the seq its own op took, and a joiner where the stream stands', () => {
      // The relay skips the sender, so without this a client only learned seqs
      // from other people's ops and a reconnect replayed its own deltas
      // back at it, applying each one twice.
      const { room } = newRoom();
      const { editor, peer } = editorAndPeer(room);
      sendFrame(room, editor, {
        kind: 'op',
        op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
      });
      const cursors = (ws: FakeSocket) => receivedOf(ws, 'cursor');
      expect(cursors(editor)).toEqual([{ kind: 'cursor', epoch: room.epoch, seq: 1 }]);
      // Peers learn the seq from the op itself, not a cursor.
      expect(cursors(peer)).toEqual([]);

      const late = makeSocket();
      room.acceptSession(asWs(late), 'view');
      sendFrame(room, late, { kind: 'hello', participant: { id: 'l', name: 'L', color: '#333' } });
      expect(cursors(late)).toEqual([{ kind: 'cursor', epoch: room.epoch, seq: 1 }]);
    });

    // A save waits for its ledger deltas to be sequenced before it writes
    // (docs/specs/012-collaboration/collab-race-hardening.md phase 6): the sender names each op with a
    // `ref`, and the cursor frame answering that op carries it back. Only a positive safe integer.
    it("echoes the op's ref on the sender's cursor frame, and nothing else", () => {
      const { room } = newRoom();
      const { editor, peer } = editorAndPeer(room);
      const remove = (id: string) => ({ kind: 'el', tabId: 't', op: { kind: 'remove', id } });
      sendFrame(room, editor, { kind: 'op', op: remove('a'), ref: 7 });
      for (const ref of [0, -1, 1.5, '8', Number.MAX_SAFE_INTEGER + 2]) {
        sendFrame(room, editor, { kind: 'op', op: remove('b'), ref });
      }
      const cursors = receivedOf(editor, 'cursor');
      expect(cursors).toEqual([
        { kind: 'cursor', epoch: room.epoch, seq: 1, ref: 7 },
        ...[2, 3, 4, 5, 6].map((seq) => ({ kind: 'cursor', epoch: room.epoch, seq })),
      ]);
      // The ref is the sender's alone: peers get the op without it.
      expect(received(peer).filter((m) => 'ref' in m)).toEqual([]);
    });

    it('never stamps a seq on an ephemeral presence op', () => {
      const { room } = newRoom();
      const { editor, peer } = editorAndPeer(room);

      sendFrame(room, editor, { kind: 'op', op: { kind: 'cursor', tabId: 't', x: 1, y: 2 } });

      const frame = opFrames(peer)[0];
      expect(frame).toBeDefined();
      expect(frame?.seq).toBeUndefined();
      expect(frame?.epoch).toBeUndefined();
      // A presence op must not advance the mutation sequence.
      expect(room.seq).toBe(0);
    });

    it('replays the delta a same-epoch client missed on reconnect', () => {
      const { room } = newRoom();
      const { editor } = editorAndPeer(room);
      // Three mutations land (seq 1..3).
      for (const id of ['a', 'b', 'c']) {
        sendFrame(room, editor, {
          kind: 'op',
          op: { kind: 'el', tabId: 't', op: { kind: 'remove', id } },
        });
      }
      // A peer that had applied up to seq 1 reconnects and asks for the rest.
      const back = makeSocket();
      room.acceptSession(asWs(back), 'edit');
      sendFrame(room, back, { kind: 'hello', participant: { id: 'b2', name: 'B', color: '#222' } });
      back.sent.length = 0;

      sendFrame(room, back, { kind: 'sync', epoch: room.epoch, lastSeq: 1 });

      const catchup = lastCatchup(back);
      expect(catchup.resync).toBe(false);
      expect(catchup.seq).toBe(3);
      expect(catchup.ops.map((o) => o.seq)).toEqual([2, 3]);
    });

    it('returns an empty non-resync delta when the client is already current', () => {
      const { room } = newRoom();
      const { editor } = editorAndPeer(room);
      sendFrame(room, editor, {
        kind: 'op',
        op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
      });
      editor.sent.length = 0;

      sendFrame(room, editor, { kind: 'sync', epoch: room.epoch, lastSeq: 1 });

      const catchup = lastCatchup(editor);
      expect(catchup.resync).toBe(false);
      expect(catchup.ops).toEqual([]);
    });

    it('replays the whole log (idempotent) for a fresh client with no epoch', () => {
      const { room } = newRoom();
      const { editor } = editorAndPeer(room);
      sendFrame(room, editor, {
        kind: 'op',
        op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
      });

      const fresh = makeSocket();
      room.acceptSession(asWs(fresh), 'edit');
      sendFrame(room, fresh, { kind: 'hello', participant: { id: 'f', name: 'F', color: '#333' } });
      fresh.sent.length = 0;

      sendFrame(room, fresh, { kind: 'sync', epoch: null, lastSeq: 0 });

      const catchup = lastCatchup(fresh);
      expect(catchup.resync).toBe(false);
      expect(catchup.ops.map((o) => o.seq)).toEqual([1]);
    });

    it('tells a client from a previous room instance (stale epoch) to re-hydrate', () => {
      const { room } = newRoom();
      const { editor } = editorAndPeer(room);
      sendFrame(room, editor, {
        kind: 'op',
        op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
      });
      editor.sent.length = 0;

      // A different epoch with prior progress can't be mapped onto our seq.
      sendFrame(room, editor, { kind: 'sync', epoch: 'a-previous-epoch', lastSeq: 5 });

      const catchup = lastCatchup(editor);
      expect(catchup.resync).toBe(true);
      expect(catchup.ops).toEqual([]);
      expect(catchup.epoch).toBe(room.epoch);
    });

    it('re-hydrates a same-epoch client that fell behind the trimmed log floor', () => {
      const { room } = newRoom();
      const { editor } = editorAndPeer(room);
      // Simulate a room whose bounded log has already trimmed its oldest ops:
      // seq has advanced to 300 but the log only still holds 200.. onward.
      // (Driving 300 real ops would hit the per-window rate cap; the floor
      // logic is what's under test here, so seed it directly.)
      room.seq = 300;
      (room as TestRoom).opLog = Array.from({ length: 100 }, (_, i) => ({
        seq: 200 + i,
        from: 'e',
        op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: `n${i}` } },
      }));
      editor.sent.length = 0;

      // lastSeq 1 is older than anything still in the log (floor 200) → resync.
      sendFrame(room, editor, { kind: 'sync', epoch: room.epoch, lastSeq: 1 });

      expect(lastCatchup(editor).resync).toBe(true);
    });

    // docs/specs/012-collaboration/resync-without-reload.md: the room used to mint a fresh epoch on every hibernation
    // wake, so any client reconnecting afterwards mismatched and resynced,
    // which cost it a full page reload. Both values now survive the wake.
    it('keeps its epoch and seq across a simulated hibernation wake', async () => {
      const store = new Map<string, unknown>();
      const before = makeRoom(makeState(store));
      await Promise.resolve();
      const { editor } = editorAndPeer(before);
      sendFrame(before, editor, {
        kind: 'op',
        op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
      });
      expect(before.seq).toBe(1);

      const after = makeRoom(makeState(store));
      await Promise.resolve();
      expect(after.epoch).toBe(before.epoch);
      expect(after.seq).toBe(before.seq);
      // The replay buffer is deliberately NOT persisted: it's a cache of
      // ops, not the ordering identity.
      expect(after.opLog).toEqual([]);
    });

    it('sends a caught-up client an empty delta after a wake, not a resync', async () => {
      const store = new Map<string, unknown>();
      const before = makeRoom(makeState(store));
      await Promise.resolve();
      const seeded = editorAndPeer(before);
      sendFrame(before, seeded.editor, {
        kind: 'op',
        op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
      });

      const after = makeRoom(makeState(store));
      await Promise.resolve();
      const { editor } = editorAndPeer(after);
      editor.sent.length = 0;
      // The client reconnects having seen everything the room issued.
      sendFrame(after, editor, { kind: 'sync', epoch: before.epoch, lastSeq: 1 });

      const catchup = lastCatchup(editor);
      expect(catchup.resync).toBe(false);
      expect(catchup.ops).toEqual([]);
    });
  });

  describe(`${Store}Room collaboration ledger (docs/specs/012-collaboration/collab-race-hardening.md phase 3)`, () => {
    function editor(room: R) {
      const ws = makeSocket();
      seat(room, ws, { role: 'edit', collabKey: ledgerKeeps === 'answers' ? ledgerKey : null });
      sendFrame(room, ws, { kind: 'hello', participant: { id: 'e', name: 'E', color: '#000' } });
      return ws;
    }

    const answer = (id: string) => ({
      kind: 'op',
      op: { kind: 'el-delta', tabId: 't1', elementId: 'card', delta: ledgerDelta(id) },
    });

    const ledger = async (room: R, epoch = room.epoch) =>
      (await room.fetch(new Request(`https://room/ledger?tab=t1&epoch=${epoch}`))).json();

    if (ledgerKeeps === 'comments') {
      it('records each comment with the seq it took, and serves the tab ledger', async () => {
        const { room } = newRoom();
        const ws = editor(room);
        sendFrame(room, ws, answer(ledgerKey));
        sendFrame(room, ws, answer('b'));
        const body = (await ledger(room)) as {
          elements: Record<string, { comments: { adds: Record<string, { seq: number }> } }>;
        };
        expect(body.elements.card!.comments.adds.a!.seq).toBe(1);
        expect(body.elements.card!.comments.adds.b!.seq).toBe(2);
      });
    }

    it('serves nothing to a cursor from another epoch', async () => {
      const { room } = newRoom();
      sendFrame(room, editor(room), answer(ledgerKey));
      expect(await ledger(room, 'some-other-epoch')).toEqual({ elements: {} });
    });

    // liveworkspace/docs/specs/002-architecture/architecture.md "A room's collaboration ledger".
    const DAY = 24 * 60 * 60 * 1000;

    const since = async (room: R, seq: number) =>
      (
        await room.fetch(new Request(`https://room/ledger?tab=t1&epoch=${room.epoch}&since=${seq}`))
      ).json();

    const elementIds = (body: unknown) => Object.keys((body as { elements: object }).elements);

    // A woken room whose daily upkeep is due, `days` on.
    async function upkeepAfter(state: FakeState, days: number) {
      vi.setSystemTime(Date.now() + days * DAY);
      state.store.set('maintenance-at', Date.now() - 1);
      const woken = makeRoom(state);
      await state.gate;
      vi.spyOn(console, 'info').mockImplementation(() => {});
      await woken.alarm();
      return woken;
    }

    it('hands a save only the entries it could merge', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      try {
        const { room } = newRoom();
        sendFrame(room, editor(room), answer(ledgerKey));
        expect(elementIds(await since(room, 0))).toEqual(['card']);
        // Seen, but changed today: still handed over.
        expect(elementIds(await since(room, 1))).toEqual(['card']);
        vi.setSystemTime(Date.now() + 2 * DAY);
        expect(await since(room, 1)).toEqual({ elements: {} });
        expect(elementIds(await since(room, 0))).toEqual(['card']);
        // No cursor, or a malformed one: the whole tab.
        expect(elementIds(await ledger(room))).toEqual(['card']);
        const odd = await room.fetch(
          new Request(`https://room/ledger?tab=t1&epoch=${room.epoch}&since=-1`),
        );
        expect(elementIds(await odd.json())).toEqual(['card']);
      } finally {
        vi.useRealTimers();
      }
    });

    it('cuts in its daily upkeep what nobody has touched for 30 days, after a wake too', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      try {
        const { room, state } = newRoom();
        const ws = editor(room);
        sendFrame(room, ws, answer(ledgerKey));
        await room.ledger.settled();
        const woken = await upkeepAfter(state, 40);
        expect(await ledger(woken)).toEqual({ elements: {} });
        expect(state.store.get('ledger-floor')).toBe(1);
        // A save whose cursor is older than the cut is logged.
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        await since(woken, 0);
        expect(warn).toHaveBeenCalledWith('[ledger] stale cursor', {
          tabId: 't1',
          since: 0,
          floor: 1,
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it('logs a failed upkeep and still finishes it', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      try {
        const { state } = newRoom();
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const list = state.storage.list;
        state.storage.list = (opts) =>
          opts.prefix === 'ledger:' ? Promise.reject(new Error('storage down')) : list(opts);
        await upkeepAfter(state, 1);
        expect(warn).toHaveBeenCalledWith('[ledger] upkeep failed', {
          error: 'Error: storage down',
        });
        expect(state.store.get('maintenance-at')).toBeGreaterThan(Date.now());
      } finally {
        vi.useRealTimers();
      }
    });

    it('does not record a view-role sender (the op is refused before it)', async () => {
      const { room } = newRoom();
      const viewer = makeSocket();
      room.acceptSession(asWs(viewer), 'view');
      sendFrame(room, viewer, {
        kind: 'hello',
        participant: { id: 'v', name: 'V', color: '#000' },
      });
      sendFrame(room, viewer, answer('v'));
      expect(await ledger(room)).toEqual({ elements: {} });
    });
  });

  describe(`${Store}Room worker mutations (docs/specs/012-collaboration/collab-race-hardening.md)`, () => {
    it('sequences a worker-made comment into the stream for everybody', async () => {
      const { room } = newRoom();
      const peer = makeSocket();
      room.acceptSession(asWs(peer), 'edit');
      sendFrame(room, peer, { kind: 'hello', participant: { id: 'p', name: 'P', color: '#000' } });
      peer.sent.length = 0;
      const op = {
        kind: 'el-delta',
        tabId: 't1',
        elementId: 'card',
        delta: { kind: 'comment-remove', commentId: 'c1' },
      };
      const res = await room.fetch(
        new Request('https://room/mutation', { method: 'POST', body: JSON.stringify({ op }) }),
      );
      expect(res.status).toBe(204);
      expect(received(peer).at(-1)).toMatchObject({
        kind: 'op',
        from: 'system',
        op,
        seq: 1,
        epoch: room.epoch,
      });
    });

    it('accepts nothing but an element delta', async () => {
      const { room } = newRoom();
      const res = await room.fetch(
        new Request('https://room/mutation', {
          method: 'POST',
          body: JSON.stringify({ op: { kind: 'tab', tabId: 't1', tab: { id: 't' } } }),
        }),
      );
      expect(res.status).toBe(400);
    });
  });

  if (ledgerKeeps !== 'notes') {
    describe(`${Store}Room comment author ids (docs/specs/012-collaboration/collab-race-hardening.md)`, () => {
      it('strips them from every op it relays, whatever a client sent', () => {
        const { room } = newRoom();
        const editor = makeSocket();
        const peer = makeSocket();
        room.acceptSession(asWs(editor), 'edit');
        room.acceptSession(asWs(peer), 'edit');
        sendFrame(room, editor, {
          kind: 'hello',
          participant: { id: 'e', name: 'Ed', color: '#000' },
        });
        sendFrame(room, peer, {
          kind: 'hello',
          participant: { id: 'p', name: 'P', color: '#111' },
        });
        const comment = {
          id: 'c',
          text: 'hi',
          createdAt: 1,
          authorName: 'Boss',
          authorColor: '#fff',
          authorId: 'owner-secret',
        };
        sendFrame(room, editor, {
          kind: 'op',
          op: {
            kind: 'el',
            tabId: 't',
            op: {
              kind: 'update',
              element: {
                id: 'a',
                type: 'shape',
                shape,
                x: 0,
                y: 0,
                width: 1,
                height: 1,
                commentThread: { comments: [comment], resolved: false },
              },
            },
          },
        });
        sendFrame(room, editor, {
          kind: 'op',
          op: {
            kind: 'el-delta',
            tabId: 't',
            elementId: 'a',
            delta: { kind: 'comment-add', comment: { ...comment, id: 'c2' } },
          },
        });
        const received = peer.sent.join('\n');
        expect(received).not.toContain('owner-secret');
        // And a posted comment carries the sender's session name, not its claim.
        expect(received).toContain('"authorName":"Ed"');
      });

      it.each(['', '   '])(
        'signs a comment as Anonymous when its sender shows the name %j',
        (name) => {
          const { room } = newRoom();
          const editor = makeSocket();
          const peer = makeSocket();
          room.acceptSession(asWs(editor), 'edit');
          room.acceptSession(asWs(peer), 'edit');
          sendFrame(room, editor, {
            kind: 'hello',
            participant: { id: 'e', name, color: '#000' },
          });
          sendFrame(room, peer, {
            kind: 'hello',
            participant: { id: 'p', name: 'P', color: '#111' },
          });
          sendFrame(room, editor, {
            kind: 'op',
            op: {
              kind: 'el-delta',
              tabId: 't',
              elementId: 'a',
              delta: {
                kind: 'comment-add',
                comment: {
                  id: 'c',
                  text: 'hi',
                  createdAt: 1,
                  authorName: name,
                  authorColor: '#fff',
                },
              },
            },
          });
          expect(peer.sent.join('\n')).toContain('"authorName":"Anonymous"');
        },
      );
    });
  }
}
