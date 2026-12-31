import { describe, expect, it, vi } from 'vitest';

import {
  asWs,
  makeSocket,
  receivedOf,
  sendFrame,
  type FakeSocket,
  type RoomKit,
  type TestRoom,
} from './room-kit';

// What each role's session may send through an item's room, and what no client may.
export function describeRoomRoles<R extends TestRoom>(
  kit: RoomKit<R>,
  f: {
    /** The product's op vocabulary (its api-schema). */
    kinds: Record<
      'MUTATION_OP_KINDS' | 'PRESENCE_OP_KINDS' | 'ROOM_OP_KINDS' | 'SYSTEM_OP_KINDS',
      readonly string[]
    >;
    /** The presence kinds a Viewer's session may not send, or the room relays to no more than one: each is the product's
     *  own case. Every other one has to relay. */
    withheld: string[];
    /** Those checked to be presence kinds at all, so none is held back that the gate no longer knows. */
    audited: string[][];
    /** What makes an op of the kind well-formed. */
    presenceBody: (kind: string) => object;
    drawn: string;
  },
): void {
  const { item, store, newRoom } = kit;
  const {
    withheld,
    audited,
    presenceBody,
    drawn,
    kinds: { MUTATION_OP_KINDS, PRESENCE_OP_KINDS, ROOM_OP_KINDS, SYSTEM_OP_KINDS },
  } = f;
  const isPresenceKind = (kind: string): boolean => PRESENCE_OP_KINDS.includes(kind);
  const Store = store[0]!.toUpperCase() + store.slice(1);
  describe(`${Store}Room op-role enforcement`, () => {
    // Drive a fully-connected session (hello sent) at a given verified
    // role, returning a `sendOp` that pushes an op frame from it.
    function connect(room: R, id: string, role?: 'edit' | 'participate' | 'view') {
      const ws = makeSocket();
      room.acceptSession(asWs(ws), role);
      sendFrame(room, ws, { kind: 'hello', participant: { id, name: id, color: '#000' } });
      return {
        ws,
        sendOp: () => sendFrame(room, ws, { kind: 'op', op: { kind: 'move', id, x: 1 } }),
      };
    }

    function opsReceived(ws: FakeSocket): unknown[] {
      return receivedOf(ws, 'op');
    }

    // docs/specs/012-collaboration/realtime-conflict-resolution.md "An invalid element".
    it("refuses an editor's element op the validator refuses: not relayed or sequenced, answered and logged", () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const { room } = newRoom();
        const editor = connect(room, 'editor', 'edit');
        const other = connect(room, 'other', 'edit');
        editor.ws.sent.length = 0;
        other.ws.sent.length = 0;
        const arrow = { id: 'r', type: 'arrow', from: 'a', to: { kind: 'free', x: 0, y: 0 } };
        const op = { kind: 'el', tabId: 't', op: { kind: 'add', element: arrow } };

        sendFrame(room, editor.ws, { kind: 'op', op, ref: 4 });

        expect(opsReceived(other.ws)).toHaveLength(0);
        expect(receivedOf(editor.ws, 'cursor')).toHaveLength(0);
        expect(room.seq).toBe(0);
        expect(receivedOf(editor.ws, 'op-refused')).toEqual([
          {
            kind: 'op-refused',
            op: 'el',
            reason: 'invalid-element',
            tabId: 't',
            elementId: 'r',
            field: 'from',
            ref: 4,
          },
        ]);
        expect(warn).toHaveBeenCalledWith('[room] element op refused', {
          op: 'el',
          reason: 'invalid-element',
          field: 'from',
        });
      } finally {
        warn.mockRestore();
      }
    });

    it("relays an editor's valid element op, and one of a kind the room does not know", () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const other = connect(room, 'other', 'edit');
      other.ws.sent.length = 0;
      const shape = { id: 'a', type: 'shape', shape: drawn, x: 0, y: 0, width: 10, height: 10 };
      const add = (element: unknown) => ({ kind: 'el', tabId: 't', op: { kind: 'add', element } });

      sendFrame(room, editor.ws, { kind: 'op', op: add(shape) });
      sendFrame(room, editor.ws, { kind: 'op', op: add({ id: 'h', type: 'hologram', from: 'a' }) });

      expect(opsReceived(other.ws)).toHaveLength(2);
      expect(receivedOf(editor.ws, 'op-refused')).toHaveLength(0);
    });

    it('relays an op from an edit-role session to peers', () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      editor.ws.sent.length = 0;
      viewer.ws.sent.length = 0;

      editor.sendOp();

      expect(opsReceived(viewer.ws)).toHaveLength(1);
    });

    it('drops an op from a view-role session so it never reaches peers', () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      editor.ws.sent.length = 0;
      viewer.ws.sent.length = 0;

      // A view-only visitor tries to inject an edit op. Viewers can read
      // live ops but must not write to peers' canvases.
      viewer.sendOp();

      expect(opsReceived(editor.ws)).toHaveLength(0);
    });

    it('drops ops from a session the upgrade admitted with no role', () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const noRole = connect(room, 'no-role', undefined);
      editor.ws.sent.length = 0;

      noRole.sendOp();

      expect(opsReceived(editor.ws)).toHaveLength(0);
    });

    for (const kind of PRESENCE_OP_KINDS.filter((k) => !withheld.includes(k))) {
      it(`relays a '${kind}' presence op from a view-role session`, () => {
        const { room } = newRoom();
        const editor = connect(room, 'editor', 'edit');
        const viewer = connect(room, 'viewer', 'view');
        editor.ws.sent.length = 0;

        sendFrame(room, viewer.ws, { kind: 'op', op: { kind, tabId: 't', ...presenceBody(kind) } });

        expect(opsReceived(editor.ws)).toHaveLength(1);
      });
    }

    // Keeps the exclusion above honest: if an excluded kind is ever removed from
    // the gate, or renamed, this fails rather than silently excluding nothing.
    it('excludes only kinds that really are in the presence set', () => {
      for (const kinds of audited) expect(kinds.filter((k) => !isPresenceKind(k))).toEqual([]);
    });

    // The dangerous direction. Everything in PRESENCE_OP_KINDS is relayed from a
    // view-role session without an edit check, so a MUTATION kind landing in that
    // set silently hands every read-only visitor a write path into the item.
    // Both lists are imported from the schema package now, so this compares two
    // lists instead of restating one: it used to hand-list the mutation kinds
    // because the only definition was a type union that could not be enumerated
    // at runtime.
    it(`lets no ${item}-mutating op kind into the presence set`, () => {
      expect(MUTATION_OP_KINDS.filter(isPresenceKind)).toEqual([]);
    });

    it('lets no system-only op kind into the presence set either', () => {
      // A system op reaching the relay from a client socket is a forgery; being
      // ALSO classified as presence would mean no role check stood in its way.
      expect(SYSTEM_OP_KINDS.filter(isPresenceKind)).toEqual([]);
    });

    // `tab-focus` is deliberately both: it rides the op channel like a mutation
    // but changes nothing in the item, so a viewer may send it. Pinned so the
    // exception stays a decision rather than an accident.
    it('keeps tab-focus on the presence side of the gate', () => {
      expect(isPresenceKind('tab-focus')).toBe(true);
    });

    // The OTHER direction, which is how `viewport` slipped through: only the
    // dangerous side was guarded, so a kind whose own wire contract calls it
    // ephemeral presence could sit outside this set indefinitely and be treated
    // as an ordered mutation by the fall-through.
    //
    // That direction cannot be checked from a list kept here: restating the nine
    // presence kinds would only prove the restatement agrees. What catches it is
    // the editor's own vocabulary: every op kind it sends or handles must appear
    // in one of the three schema lists, checked in
    // apps/live/app/item/[id]/room-op-vocabulary.test.ts. What this file can
    // still pin is that the gate reads the schema's list at all.
    it('classifies every op kind in the shared vocabulary, and only those', () => {
      const classified = [...PRESENCE_OP_KINDS, ...MUTATION_OP_KINDS, ...SYSTEM_OP_KINDS];
      expect([...classified].sort()).toEqual([...ROOM_OP_KINDS].sort());
      // No kind may be two things at once: which of the three it is decides its
      // ordering, its role gate, and whether a client may send it at all.
      expect(new Set(classified).size).toBe(classified.length);
    });

    // Follow-me (docs/specs/012-collaboration/follow-me-viewport.md). Two properties, and both were broken while
    // `viewport` sat outside the presence set.
    it('relays a viewport from a view-role session, unordered and unlogged', () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      editor.ws.sent.length = 0;

      sendFrame(room, viewer.ws, {
        kind: 'op',
        op: { kind: 'viewport', tabId: 't', pan: { x: 10, y: 20 }, zoom: 1.5 },
      });

      // Followable at view role: the role gate drops any non-presence op from a
      // viewer, so this arrived nowhere: on a link whose whole audience is the
      // people most likely to want following.
      const received = opsReceived(editor.ws);
      expect(received).toHaveLength(1);
      // Unordered: a `seq` would put it in the ordered stream, and at 10 Hz it
      // would push every real mutation out of the 256-slot catch-up log within
      // half a minute of somebody scrolling, forcing the next reconnecting peer
      // into a full D1 re-hydrate.
      expect(received[0]).not.toHaveProperty('seq');
    });

    // A camera a follower would apply (docs/specs/012-collaboration/follow-me-viewport.md): one that is not a
    // camera, sent as a frame arrives (an Infinity goes over JSON as null), reaches nobody.
    it('drops a malformed viewport rather than relay it to a follower', () => {
      const { room } = newRoom();
      connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      const follower = connect(room, 'follower', 'view');
      follower.ws.sent.length = 0;
      for (const op of [
        { kind: 'viewport', tabId: 't', zoom: 1 },
        { kind: 'viewport', tabId: 't', pan: { x: 0, y: 0 }, zoom: null },
        { kind: 'viewport', tabId: 't', pan: { x: 0, y: 0 }, zoom: 0 },
        { kind: 'viewport', tabId: 't', pan: { x: 'a', y: 0 }, zoom: 1 },
        { kind: 'viewport', tabId: 7, pan: { x: 0, y: 0 }, zoom: 1 },
      ]) {
        sendFrame(room, viewer.ws, { kind: 'op', op });
      }
      expect(opsReceived(follower.ws)).toHaveLength(0);
    });

    // docs/specs/008-canvas/drag-preview.md: an editor's live drag relays unordered, and a viewer's never
    // relays at all: a viewer must not make others' elements appear to move.
    it("relays an editor's drag preview unordered, and drops a viewer's", () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      const other = connect(room, 'other', 'edit');
      other.ws.sent.length = 0;
      const op = { kind: 'drag-preview', tabId: 't', patches: [{ id: 'a', x: 10, y: 20 }] };

      sendFrame(room, viewer.ws, { kind: 'op', op });
      expect(opsReceived(other.ws)).toHaveLength(0);

      sendFrame(room, editor.ws, { kind: 'op', op });
      const received = opsReceived(other.ws);
      expect(received).toHaveLength(1);
      expect(received[0]).not.toHaveProperty('seq');
    });

    it('keeps viewports out of the catch-up log entirely', () => {
      // The expensive half. Every ordered op costs a `seq` and a slot in the
      // 256-entry log, and at 10 Hz a scrolling editor filled the whole thing
      // with camera positions in ~26s, pushing `floor` past every real mutation
      // so the next reconnecting peer got `resync` and re-hydrated from D1.
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      sendFrame(room, editor.ws, {
        kind: 'op',
        op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
      });
      for (let i = 0; i < 5; i++) {
        sendFrame(room, editor.ws, {
          kind: 'op',
          op: { kind: 'viewport', tabId: 't', pan: { x: i, y: i }, zoom: 1 },
        });
      }

      // A peer that has seen nothing asks for the delta. It should be the one
      // real mutation, with the viewports consuming neither a seq nor a slot.
      const back = connect(room, 'back', 'edit');
      sendFrame(room, back.ws, { kind: 'sync', epoch: room.epoch, lastSeq: 0 });
      type Catchup = {
        kind: string;
        resync: boolean;
        seq: number;
        ops: { op: { kind: string } }[];
      };
      const catchup = back.ws.sent
        .map((s) => JSON.parse(s) as Catchup)
        .filter((m) => m.kind === 'catchup')
        .at(-1)!;
      expect(catchup.resync).toBe(false);
      expect(catchup.seq).toBe(1);
      expect(catchup.ops.map((o) => o.op.kind)).toEqual(['el']);
    });

    it('still drops a mutation op from a view-role session', () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      editor.ws.sent.length = 0;

      // A view-only visitor must not inject canvas edits into peers.
      sendFrame(room, viewer.ws, { kind: 'op', op: { kind: 'tab', tabId: 't', tab: { id: 't' } } });

      expect(opsReceived(editor.ws)).toHaveLength(0);
    });

    it("never relays 'share-revoked' from a client socket, even at edit role", () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const victim = connect(room, 'victim', 'view');
      victim.ws.sent.length = 0;

      // share-revoked is system-only (worker /broadcast). An edit-role peer
      // forging it with the code from their own URL would force-redirect
      // every collaborator out of the session.
      sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'share-revoked', code: 'CODE-1' } });

      expect(opsReceived(victim.ws)).toHaveLength(0);
    });

    it(`never relays '${item}-trashed' from a client socket, even at edit role`, () => {
      // A forged one would end everyone's session with the deleted state.
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const victim = connect(room, 'victim', 'view');
      victim.ws.sent.length = 0;

      sendFrame(room, editor.ws, { kind: 'op', op: { kind: `${item}-trashed` } });

      expect(opsReceived(victim.ws)).toHaveLength(0);
    });

    it('drops frames over the size cap before they fan out', () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const peer = connect(room, 'peer', 'edit');
      peer.ws.sent.length = 0;

      // Ops re-broadcast opaquely to every peer, so an uncapped frame lets
      // one socket fan a multi-MB payload out to the whole room.
      room.webSocketMessage(
        asWs(editor.ws),
        JSON.stringify({
          kind: 'op',
          op: { kind: 'cursor', tabId: 'x'.repeat(300 * 1024), x: 1, y: 2 },
        }),
      );

      expect(opsReceived(peer.ws)).toHaveLength(0);
    });

    it('caps the per-session frame rate inside one sliding window', () => {
      // Freeze the clock so every frame lands in a single 1s window and the
      // over-cap count is deterministic.
      vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const peer = connect(room, 'peer', 'edit');
      peer.ws.sent.length = 0;

      // The hello above consumed 1 slot of the 240-frame window, so of 300
      // ops only 239 relay; the rest silently drop (no disconnect).
      for (let i = 0; i < 300; i++) {
        sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'cursor', tabId: 't', x: i, y: 0 } });
      }

      expect(opsReceived(peer.ws)).toHaveLength(239);
    });
  });
}
