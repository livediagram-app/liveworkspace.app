import { describe, expect, it, vi } from 'vitest';

import {
  asWs,
  makeSocket,
  presence,
  receivedOf,
  sendFrame,
  type FakeSocket,
  type RoomKit,
  type TestRoom,
} from './room-kit';
import { DatabaseSync } from 'node:sqlite';
import { nodeItemSql } from '@liveworkspace/index-app/testing';

// What a session on a link to one tab hears and may change, who a changed access closes, and the key a room stamps on
// what a session writes.
export function describeRoomScope<R extends TestRoom>(
  kit: RoomKit<R>,
  f: {
    /** Whether a workbench opens the product's items, under a pairing of its own. */
    workbenches: boolean;
    comments: boolean;
    /** Whether the room itself knows the item's pictures. liveplanner asks its store, in cases of its own. */
    knowsPictures: boolean;
  },
): void {
  const { item, store, newRoom, seat, seedSession, scopedSession } = kit;
  const { workbenches, comments, knowsPictures } = f;
  const Store = store[0]!.toUpperCase() + store.slice(1);
  // docs/specs/013-workspace/tab-scoped-share-links.md, Realtime. A session admitted on a link scoped to tab
  // t2 receives nothing about t1, can't change t1, and is shut out when its
  // link is revoked or rescoped.
  describe(`${Store}Room tab-scoped sessions`, () => {
    const ops = (ws: FakeSocket) => receivedOf(ws, 'op').map((m) => m.op);

    it('keeps another tab out of a scoped session and lets its own through', () => {
      const { room, state } = newRoom();
      const owner = makeSocket();
      const scoped = makeSocket();
      scopedSession(state, owner, presence('p-o', 'edit'), null);
      scopedSession(state, scoped, presence('p-s', 'view'), 't2');
      sendFrame(room, owner, { kind: 'op', op: { kind: 'el', tabId: 't1', op: { type: 'x' } } });
      sendFrame(room, owner, { kind: 'op', op: { kind: 'el', tabId: 't2', op: { type: 'y' } } });
      expect(ops(scoped)).toEqual([{ kind: 'el', tabId: 't2', op: { type: 'y' } }]);
    });

    it(`hands a scoped session a redacted ${item}-meta`, () => {
      const { room, state } = newRoom();
      const owner = makeSocket();
      const scoped = makeSocket();
      scopedSession(state, owner, presence('p-o', 'edit'), null);
      scopedSession(state, scoped, presence('p-s', 'view'), 't2');
      sendFrame(room, owner, {
        kind: 'op',
        op: {
          kind: `${item}-meta`,
          name: 'Plan',
          tabs: [
            { id: 't1', name: 'Pricing', orderIndex: 0 },
            { id: 't2', name: 'Roadmap', orderIndex: 1 },
          ],
        },
      });
      expect(ops(scoped)[0]).toHaveProperty(['tabs', 0], {
        id: 't1',
        name: '',
        orderIndex: 0,
        outOfScope: true,
      });
    });

    it(`refuses a scoped session changing another tab, or the ${item}`, () => {
      const { room, state } = newRoom();
      const owner = makeSocket();
      const scoped = makeSocket();
      scopedSession(state, owner, presence('p-o', 'edit'), null);
      scopedSession(state, scoped, presence('p-s', 'edit'), 't2');
      sendFrame(room, scoped, { kind: 'op', op: { kind: 'el', tabId: 't1', op: {} } });
      sendFrame(room, scoped, { kind: 'op', op: { kind: `${item}-meta`, name: 'x', tabs: [] } });
      expect(ops(owner)).toEqual([]);
      sendFrame(room, scoped, { kind: 'op', op: { kind: 'el', tabId: 't2', op: {} } });
      expect(ops(owner)).toEqual([{ kind: 'el', tabId: 't2', op: {} }]);
    });

    it('filters the catch-up replay the same way', () => {
      const { room, state } = newRoom();
      const owner = makeSocket();
      scopedSession(state, owner, presence('p-o', 'edit'), null);
      sendFrame(room, owner, { kind: 'op', op: { kind: 'el', tabId: 't1', op: {} } });
      sendFrame(room, owner, { kind: 'op', op: { kind: 'el', tabId: 't2', op: {} } });
      const scoped = makeSocket();
      scopedSession(state, scoped, presence('p-s', 'view'), 't2');
      sendFrame(room, scoped, { kind: 'sync', epoch: null, lastSeq: 0 });
      const catchup = receivedOf(scoped, 'catchup')[0]!;
      expect(catchup.ops.map((o) => ('tabId' in o.op ? o.op.tabId : undefined))).toEqual(['t2']);
    });

    for (const kind of ['share-revoked', 'share-rescoped']) {
      it(`closes the sockets a ${kind} code admitted, after telling them`, async () => {
        const { room, state } = newRoom();
        const holder = makeSocket() as FakeSocket & { closed?: [number, string] };
        const other = makeSocket() as FakeSocket & { closed?: [number, string] };
        scopedSession(state, holder, presence('p-h', 'view'), 't2', 'CODE2345');
        scopedSession(state, other, presence('p-x', 'view'), null, 'OTHER234');
        await room.fetch(
          new Request('https://room/broadcast', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ op: { kind, code: 'CODE2345' } }),
          }),
        );
        expect(ops(holder)).toEqual([{ kind, code: 'CODE2345' }]);
        expect(holder.closed?.[0]).toBe(4003);
        expect(other.closed).toBeUndefined();
      });
    }

    it(`closes every socket with 4004 when the ${item} is trashed, after telling them`, async () => {
      // docs/specs/013-workspace/trash.md: open sessions end the moment the
      // item goes to the Trash, each told why.
      const { room, state } = newRoom();
      const owner = makeSocket() as FakeSocket & { closed?: [number, string] };
      const visitor = makeSocket() as FakeSocket & { closed?: [number, string] };
      scopedSession(state, owner, presence('p-o', 'edit'), null);
      scopedSession(state, visitor, presence('p-v', 'view'), 't2', 'CODE2345');
      await room.fetch(
        new Request('https://room/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ op: { kind: `${item}-trashed` } }),
        }),
      );
      for (const ws of [owner, visitor]) {
        expect(ops(ws)).toEqual([{ kind: `${item}-trashed` }]);
        expect(ws.closed).toEqual([4004, `${item}-trashed`]);
      }
    });

    // docs/specs/015-api/api.md "Access changes end the sessions they affect": the api's internal
    // /close-sessions ends only the matched sessions, with 4005, and broadcasts nothing.
    describe('POST /close-sessions', () => {
      const TAG = 'a'.repeat(64);

      const closeSessions = (room: R, body: unknown) =>
        room.fetch(
          new Request('https://room/close-sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
        );

      it('closes every share-code session when a password is set, keeping the owner and team', async () => {
        const { room, state } = newRoom();
        const owner = makeSocket() as FakeSocket & { closed?: [number, string] };
        const member = makeSocket() as FakeSocket & { closed?: [number, string] };
        const visitor = makeSocket() as FakeSocket & { closed?: [number, string] };
        const scopedVisitor = makeSocket() as FakeSocket & { closed?: [number, string] };
        scopedSession(state, owner, presence('p-o', 'edit'), null);
        scopedSession(state, member, presence('p-m', 'edit'), null);
        scopedSession(state, visitor, presence('p-v', 'edit'), null, 'CODE2345');
        scopedSession(state, scopedVisitor, presence('p-s', 'view'), 't2', 'OTHER234');
        const res = await closeSessions(room, { match: 'share-code' });
        expect(res.status).toBe(204);
        expect(visitor.closed).toEqual([4005, 'access-changed']);
        expect(scopedVisitor.closed).toEqual([4005, 'access-changed']);
        expect(owner.closed).toBeUndefined();
        expect(member.closed).toBeUndefined();
        // Nobody is told: the close is the whole message.
        for (const ws of [owner, member]) expect(ops(ws)).toEqual([]);
      });

      // one-explorer.md "Archived from elsewhere while open" (Work Tracker 1242): the owner's, a teammate's and a link
      // visitor's sockets all close with 4010, and nobody is sent anything first.
      it('closes every session with 4010 when the item is archived, telling nobody', async () => {
        const { room, state } = newRoom();
        const owner = makeSocket() as FakeSocket & { closed?: [number, string] };
        const member = makeSocket() as FakeSocket & { closed?: [number, string] };
        const visitor = makeSocket() as FakeSocket & { closed?: [number, string] };
        scopedSession(state, owner, presence('p-o', 'edit'), null);
        scopedSession(state, member, presence('p-m', 'view'), null);
        scopedSession(state, visitor, presence('p-v', 'edit'), 't2', 'CODE2345');
        const res = await closeSessions(room, { match: 'archived' });
        expect(res.status).toBe(204);
        for (const ws of [owner, member, visitor]) {
          expect(ws.closed).toEqual([4010, 'item-archived']);
          expect(ops(ws)).toEqual([]);
        }
      });

      it("closes only the departed member's sessions by their person tag", async () => {
        const { room, state } = newRoom();
        const gone = makeSocket() as FakeSocket & { closed?: [number, string] };
        const stays = makeSocket() as FakeSocket & { closed?: [number, string] };
        const untagged = makeSocket() as FakeSocket & { closed?: [number, string] };
        scopedSession(state, gone, presence('p-g', 'edit'), null);
        scopedSession(state, stays, presence('p-s', 'edit'), null);
        scopedSession(state, untagged, presence('p-u', 'view'), null, 'CODE2345');
        Object.assign(gone.attachment as object, { personTag: TAG });
        Object.assign(stays.attachment as object, { personTag: 'b'.repeat(64) });
        await closeSessions(room, { match: 'person', personTag: TAG });
        expect(gone.closed).toEqual([4005, 'access-changed']);
        expect(stays.closed).toBeUndefined();
        expect(untagged.closed).toBeUndefined();
      });

      if (workbenches) {
        it("closes only one workbench pairing's sockets, with 4006", async () => {
          const PAIRING = '3f1c9a2e-7b4d-4c8e-9a1f-2b3c4d5e6f70';
          const { room, state } = newRoom();
          const frame = makeSocket() as FakeSocket & { closed?: [number, string] };
          const other = makeSocket() as FakeSocket & { closed?: [number, string] };
          const person = makeSocket() as FakeSocket & { closed?: [number, string] };
          scopedSession(state, frame, presence('p-f', 'edit'), null);
          scopedSession(state, other, presence('p-o', 'edit'), null);
          scopedSession(state, person, presence('p-p', 'edit'), null);
          Object.assign(frame.attachment as object, { personTag: TAG, workbenchPairing: PAIRING });
          Object.assign(other.attachment as object, {
            personTag: TAG,
            workbenchPairing: '00000000-0000-4000-8000-000000000000',
          });
          Object.assign(person.attachment as object, { personTag: TAG });
          await closeSessions(room, { match: 'workbench', pairingId: PAIRING });
          expect(frame.closed).toEqual([4006, 'workbench-ended']);
          expect(other.closed).toBeUndefined();
          expect(person.closed).toBeUndefined();
        });
      }

      // docs/specs/015-api/public-api-and-tokens.md "Revoking a token": only the sockets the revoked token's room
      // tickets opened close, with 4005; another token's view and a person's session stay open.
      it("closes a revoked token's sockets, and leaves another token's and a person's open", async () => {
        const TOKEN = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
        const OTHER = '00000000-0000-4000-8000-000000000000';
        const { room } = newRoom();
        type Closable = FakeSocket & { closed?: [number, string] };
        const closable = (): Closable => {
          const ws = makeSocket() as Closable;
          (ws as unknown as { close: (code: number, reason: string) => void }).close = (
            code,
            reason,
          ) => {
            ws.closed = [code, reason];
          };
          return ws;
        };
        const [revoked, other, person] = [closable(), closable(), closable()] as [
          Closable,
          Closable,
          Closable,
        ];
        // As the upgrade admits a token's view (X-Verified-Api-Token, room-session.ts `apiToken`).
        const watch = (ws: Closable, token: string) =>
          seat(room, ws, { role: 'view', apiToken: token });
        watch(revoked, TOKEN);
        watch(other, OTHER);
        room.acceptSession(asWs(person), 'edit');
        expect((revoked.attachment as { apiToken?: string }).apiToken).toBe(TOKEN);
        expect((await closeSessions(room, { match: 'token', tokenId: TOKEN })).status).toBe(204);
        expect(revoked.closed).toEqual([4005, 'access-changed']);
        expect(other.closed).toBeUndefined();
        expect(person.closed).toBeUndefined();
      });

      it('400s a match it does not know, closing nobody', async () => {
        const { room, state } = newRoom();
        const visitor = makeSocket() as FakeSocket & { closed?: [number, string] };
        scopedSession(state, visitor, presence('p-v', 'view'), null, 'CODE2345');
        for (const body of [{}, { match: 'everyone' }, { match: 'person', personTag: 'short' }]) {
          expect((await closeSessions(room, body)).status).toBe(400);
        }
        expect(visitor.closed).toBeUndefined();
      });
    });

    it('pins the scope and code on the session at admission', () => {
      const { room } = newRoom();
      const ws = makeSocket();
      (room as unknown as { state: { acceptWebSocket: () => void } }).state.acceptWebSocket =
        () => {};
      seat(room, ws, { role: 'view', tabScope: 't2', shareCode: 'CODE2345' });
      expect(ws.attachment).toMatchObject({ tabScope: 't2', shareCode: 'CODE2345' });
    });

    if (workbenches) {
      it('pins a workbench pairing on the session at admission', () => {
        const { room } = newRoom();
        const ws = makeSocket();
        (room as unknown as { state: { acceptWebSocket: () => void } }).state.acceptWebSocket =
          () => {};
        seat(room, ws, { role: 'edit', personTag: 'a'.repeat(64), pairing: 'pair-1' });
        expect(ws.attachment).toMatchObject({ workbenchPairing: 'pair-1' });
      });
    }
  });

  // docs/specs/012-collaboration/follow-me-viewport.md "Who follows whom": the room keeps who follows whom and tells
  // each person, on their own socket, who follows them. Nobody else hears it.
  describe(`${Store}Room follow`, () => {
    const followers = (ws: FakeSocket) => receivedOf(ws, 'followers').map((m) => m.ids);

    it('tells the person followed, and only them, as follows start, move, stop and leave', () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      const b = makeSocket();
      const c = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      seedSession(state, b, presence('p-b', 'view'));
      seedSession(state, c, presence('p-c', 'edit'));

      sendFrame(room, b, { kind: 'op', op: { kind: 'follow', target: 'p-a' } });
      sendFrame(room, c, { kind: 'op', op: { kind: 'follow', target: 'p-a' } });
      expect(followers(a)).toEqual([['p-b'], ['p-b', 'p-c']]);
      // Nothing relayed to anyone else.
      expect(b.sent.concat(c.sent).some((s) => s.includes('"follow"'))).toBe(false);

      // c moves to b: a loses one, b gains one.
      sendFrame(room, c, { kind: 'op', op: { kind: 'follow', target: 'p-b' } });
      expect(followers(a).at(-1)).toEqual(['p-b']);
      expect(followers(b)).toEqual([['p-c']]);

      // b stops; then c leaves the room.
      sendFrame(room, b, { kind: 'op', op: { kind: 'follow', target: null } });
      expect(followers(a).at(-1)).toEqual([]);
      state.sockets = state.sockets.filter((s) => s !== asWs(c));
      room.webSocketClose(asWs(c));
      expect(followers(b).at(-1)).toEqual([]);
    });
  });

  describe('the collab key (docs/specs/013-workspace/share-roles.md "The collab key")', () => {
    const MINE = '1'.repeat(32);

    const THEIRS = '2'.repeat(32);

    const PERSON = '3'.repeat(24);

    // A session the upgrade gave `key` (null: none), whose hello claims THEIRS.
    function join(room: R, key: string | null, name: string): FakeSocket {
      const ws = makeSocket();
      seat(room, ws, { role: 'edit', collabKey: key, reactionPerson: key ? PERSON : null });
      sendFrame(room, ws, {
        kind: 'hello',
        participant: { id: name, name, color: '#000', key: THEIRS },
      });
      return ws;
    }

    it('tells the session alone the key the upgrade pinned, whatever its hello claims', () => {
      const { room } = newRoom();
      const peer = join(room, THEIRS, 'peer');
      peer.sent.length = 0;
      const me = join(room, MINE, 'me');
      expect(receivedOf(me, 'collab-key')).toEqual([{ kind: 'collab-key', key: MINE }]);
      expect(receivedOf(peer, 'collab-key')).toEqual([]);
    });

    it('mints a key for a session the upgrade gave none', () => {
      const { room } = newRoom();
      const [frame] = receivedOf(join(room, null, 'visitor'), 'collab-key');
      expect(frame?.key).toMatch(/^[0-9a-f]{32}$/);
      expect(frame?.key).not.toBe(THEIRS);
    });

    if (comments) {
      it("stamps an editor's reaction with its own key and person, never the ones it names", () => {
        const { room } = newRoom();
        const peer = join(room, THEIRS, 'peer');
        const me = join(room, MINE, 'me');
        peer.sent.length = 0;
        const delta = {
          kind: 'comment-react',
          commentId: 'c',
          emoji: 'heart',
          by: THEIRS,
          name: 'x',
          on: true,
        };
        sendFrame(room, me, {
          kind: 'op',
          op: { kind: 'el-delta', tabId: 't', elementId: 'e', delta },
        });
        const op = receivedOf(peer, 'op')[0]?.op as
          { delta: { by: string; person?: string } } | undefined;
        expect(op?.delta.by).toBe(MINE);
        expect(op?.delta.person).toBe(PERSON);
      });
    }

    // docs/specs/012-collaboration/realtime-conflict-resolution.md "A patch is the room's alone".
    it("refuses an editor's patch op, which only the room makes", () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const { room } = newRoom();
        const peer = join(room, THEIRS, 'peer');
        const me = join(room, MINE, 'me');
        peer.sent.length = 0;
        const patch = { kind: 'patch', id: 'e', set: { type: 'nonsense', x: 'far' } };
        sendFrame(room, me, { kind: 'op', op: { kind: 'el', tabId: 't', op: patch }, ref: 3 });
        expect(receivedOf(peer, 'op')).toHaveLength(0);
        expect(receivedOf(me, 'op-refused')).toEqual([
          {
            kind: 'op-refused',
            op: 'el',
            reason: 'room-made-op',
            tabId: 't',
            elementId: 'e',
            field: 'kind',
            ref: 3,
          },
        ]);
      } finally {
        warn.mockRestore();
      }
    });
  });

  if (knowsPictures) {
    // docs/specs/009-elements/images.md "A tab-scoped writer places only its own pictures": a scoped Editor's op naming a
    // picture the item already knows (placed on another tab, or granted) that its tab does not place is dropped, so an
    // unscoped peer never saves it into the tab. An id the item does not know yet (a fresh upload) still relays.
    describe('a tab-scoped Editor placing pictures', () => {
      it(`drops an op naming a picture its tab doesn't place that the ${item} knows`, () => {
        const { room, state } = newRoom();
        const db = new DatabaseSync(':memory:');
        db.exec(`CREATE TABLE image_refs (tab_id TEXT NOT NULL, image_id TEXT NOT NULL, PRIMARY KEY (tab_id, image_id));
             CREATE TABLE image_grants (image_id TEXT PRIMARY KEY, created_at INTEGER NOT NULL);
             INSERT INTO image_refs VALUES ('t1', 'img-mine'), ('t2', 'img-theirs');
             INSERT INTO image_grants VALUES ('img-granted', 1);`);
        (state.storage as unknown as { sql: unknown }).sql = nodeItemSql(db);
        (room as unknown as { schemaReady: boolean }).schemaReady = true;
        const scoped = makeSocket();
        const peer = makeSocket();
        const owner = makeSocket();
        seedSession(state, scoped, { ...presence('scoped', 'edit'), tabId: 't1' });
        (scoped.attachment as { tabScope?: string }).tabScope = 't1';
        seedSession(state, peer, { ...presence('peer', 'edit'), tabId: 't1' });
        seedSession(state, owner, { ...presence('owner', 'edit'), tabId: 't1' });
        const picture = (id: string, imageId: string) => ({
          id,
          type: 'image',
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          imageId,
        });
        const place = (id: string, imageId: string) => ({
          kind: 'el',
          tabId: 't1',
          op: { kind: 'add', at: 0, element: picture(id, imageId) },
        });
        const relayed = () =>
          receivedOf(peer, 'op').map((m) => {
            const op = m.op as { kind: string; op?: { element?: { id: string }; id?: string } };
            return op.op?.element?.id ?? op.op?.id ?? op.kind;
          });
        for (const [id, imageId] of [
          ['e1', 'img-mine'],
          ['e2', 'img-theirs'],
          ['e3', 'img-granted'],
          ['e4', 'img-new'],
        ]) {
          sendFrame(room, scoped, { kind: 'op', op: place(id!, imageId!) });
        }
        sendFrame(room, scoped, {
          kind: 'op',
          op: {
            kind: 'el',
            tabId: 't1',
            op: { kind: 'patch', id: 'e1', set: { imageId: 'img-theirs' } },
          },
        });
        sendFrame(room, scoped, {
          kind: 'op',
          op: {
            kind: 'tab',
            tabId: 't1',
            tab: { id: 't1', elements: [picture('e6', 'img-theirs')] },
          },
        });
        expect(relayed()).toEqual(['e1', 'e4']);
        // An unscoped Editor places any picture.
        sendFrame(room, owner, { kind: 'op', op: place('e5', 'img-theirs') });
        expect(relayed()).toEqual(['e1', 'e4', 'e5']);
      });
    });
  }
}
