import { describe, expect, it, vi } from 'vitest';

import {
  asWs,
  makeSocket,
  presence,
  received,
  receivedOf,
  sendFrame,
  type FakeSocket,
  type RoomKit,
  type TestRoom,
} from './room-kit';
import { DatabaseSync } from 'node:sqlite';
import { nodeItemSql } from '@liveworkspace/index-app/testing';

// Agents and their owners in an item's room: changesets, who holds what, and an agent's presence.
export function describeRoomAgents<R extends TestRoom>(
  kit: RoomKit<R>,
  f: {
    /** Who may free somebody's selection, under the product's own doc; null where nobody may. */
    locks: { docs: string; by: 'editors' | 'facilitator' } | null;
    /** Whether a Viewer's selection counts to an agent about to write there. */
    viewersHold: boolean;
    /** Whether the item keeps a component library. */
    components: boolean;
    shape: string;
  },
): void {
  const { item, store, newRoom, makeState, makeRoom, seat, seedSession, namesFromHello } = kit;
  const { locks, viewersHold, components, shape } = f;
  const helloName = (id: string) => (namesFromHello ? `Name ${id}` : 'forged');
  const Store = store[0]!.toUpperCase() + store.slice(1);
  if (locks) {
    describe(`${Store}Room freeing a selection lock (${locks.docs})`, () => {
      // Sent frames as the fake socket recorded them.
      const framesOf = (ws: FakeSocket) =>
        ws.sent.map((raw) => JSON.parse(raw) as { kind: string });

      const released = (ws: FakeSocket) =>
        framesOf(ws).filter((f) => f.kind === 'selection-released');

      function room3() {
        const { room, state } = newRoom();
        const host = makeSocket();
        const holder = makeSocket();
        const bystander = makeSocket();
        seedSession(state, host, presence('host', 'edit'));
        seedSession(state, holder, presence('holder', 'edit'));
        seedSession(state, bystander, presence('bystander', 'edit'));
        return { room, host, holder, bystander };
      }

      const unlock = (target = 'holder', elementId = 'el-1') => ({
        kind: 'facilitator',
        action: 'unlock',
        target,
        elementId,
      });

      it('tells the holder alone, and nobody else', () => {
        // The addressing IS the delivery: a client is never told its own presence
        // id (docs/specs/015-api/public-api-and-tokens.md §6), so a broadcast naming a target would reach nobody able
        // to recognise itself in it.
        const { room, host, holder, bystander } = room3();
        sendFrame(room, host, unlock());
        expect(released(holder)).toEqual([
          { kind: 'selection-released', elementId: 'el-1', by: 'host' },
        ]);
        expect(released(bystander)).toEqual([]);
        expect(released(host)).toEqual([]);
      });

      if (locks.by === 'facilitator') {
        it('refuses a view-role visitor, even while nobody is facilitating', () => {
          const { room, state } = newRoom();
          const viewer = makeSocket();
          const holder = makeSocket();
          seedSession(state, viewer, presence('viewer', 'view'));
          seedSession(state, holder, presence('holder', 'edit'));
          sendFrame(room, viewer, unlock());
          expect(released(holder)).toEqual([]);
        });

        it('refuses somebody who is not running the session', () => {
          const { room, host, holder, bystander } = room3();
          // Give the baton to `host`, then have a bystander try to use it.
          sendFrame(room, host, { kind: 'facilitator', action: 'claim' });
          sendFrame(room, bystander, unlock());
          expect(released(holder)).toEqual([]);
        });

        it('lets the facilitator use it once they hold the baton', () => {
          const { room, host, holder } = room3();
          sendFrame(room, host, { kind: 'facilitator', action: 'claim' });
          sendFrame(room, host, unlock());
          expect(released(holder)).toHaveLength(1);
        });
      }

      if (locks.by === 'editors') {
        it('refuses a view-role visitor', () => {
          const { room, state } = newRoom();
          const viewer = makeSocket();
          const holder = makeSocket();
          seedSession(state, viewer, presence('viewer', 'view'));
          seedSession(state, holder, presence('holder', 'edit'));
          sendFrame(room, viewer, unlock());
          expect(released(holder)).toEqual([]);
        });

        it('lets any editor free a hold', () => {
          const { room, bystander, holder } = room3();
          sendFrame(room, bystander, unlock());
          expect(released(holder)).toEqual([
            { kind: 'selection-released', elementId: 'el-1', by: 'bystander' },
          ]);
        });
      }

      it("lets a tab-scoped editor free a hold on its own tab only, never on one it can't reach", () => {
        const { room, state } = newRoom();
        const scoped = makeSocket();
        const onOther = makeSocket();
        const onMine = makeSocket();
        seedSession(state, scoped, presence('scoped', 'edit'));
        (scoped.attachment as { tabScope?: string }).tabScope = 't1';
        seedSession(state, onOther, { ...presence('other', 'edit'), tabId: 't2' });
        seedSession(state, onMine, { ...presence('mine', 'edit'), tabId: 't1' });
        sendFrame(room, scoped, unlock('other'));
        sendFrame(room, scoped, unlock('mine'));
        expect(released(onOther)).toEqual([]);
        expect(released(onMine)).toEqual([
          { kind: 'selection-released', elementId: 'el-1', by: 'scoped' },
        ]);
      });

      it('ignores an unlock aimed at yourself', () => {
        const { room, host } = room3();
        sendFrame(room, host, unlock('host'));
        expect(released(host)).toEqual([]);
      });

      it('ignores a target who has already left, silently', () => {
        // Answering would tell a peer which presence ids are live.
        const { room, host, holder, bystander } = room3();
        sendFrame(room, host, unlock('ghost'));
        expect(released(holder)).toEqual([]);
        expect(released(bystander)).toEqual([]);
        expect(released(host)).toEqual([]);
      });

      it('ignores a missing or empty elementId', () => {
        const { room, host, holder } = room3();
        sendFrame(room, host, { kind: 'facilitator', action: 'unlock', target: 'holder' });
        sendFrame(room, host, unlock('holder', ''));
        expect(released(holder)).toEqual([]);
      });

      if (locks.by === 'facilitator') {
        it('moves no baton: it uses one', () => {
          const { room, host, holder } = room3();
          sendFrame(room, host, unlock());
          // A facilitator frame would have gone out had the baton changed hands.
          expect(framesOf(holder).some((f) => f.kind === 'facilitator')).toBe(false);
        });
      }
    });
  }

  // Agent changesets (docs/specs/024-agents/agent-changesets.md "What the room does").
  describe(`${Store}Room and agent changesets`, () => {
    const changeset = {
      kind: 'changeset',
      tabId: 't1',
      id: 'cs_0000000001',
      rev: 2,
      prevRev: null,
      author: { name: 'Webber', color: '#0ea5e9' },
      counts: { added: 1, changed: 0, removed: 0 },
      elementOps: [
        {
          kind: 'add',
          at: 0,
          element: { id: 'b', type: 'shape', shape, x: 0, y: 0, width: 1, height: 1 },
        },
      ],
    };

    function join(
      room: R,
      id: string,
      personTag: string | null = null,
      role: 'edit' | 'view' = 'edit',
    ) {
      const ws = makeSocket();
      seat(room, ws, { role, personTag, name: `Name ${id}` });
      sendFrame(room, ws, {
        kind: 'hello',
        participant: { id, name: helloName(id), color: '#abc' },
      });
      ws.sent.length = 0;
      return ws;
    }

    const presenceIdOf = (ws: FakeSocket) => (ws.attachment as { presenceId: string }).presenceId;

    const mutation = (op: unknown) =>
      new Request('https://room/mutation', { method: 'POST', body: JSON.stringify({ op }) });

    const selections = async (room: R, query: string) =>
      await (
        await room.fetch(new Request(`https://room/selections?${query}`))
      ).json<{
        selections: unknown[];
      }>();

    it('sequences a changeset in one slot for everybody, outside the ledger', async () => {
      const { room, state } = newRoom();
      const peer = join(room, 'p');
      expect((await room.fetch(mutation(changeset))).status).toBe(204);
      expect(received(peer).at(-1)).toMatchObject({
        kind: 'op',
        from: 'system',
        op: changeset,
        seq: 1,
      });
      expect(room.opLog).toHaveLength(1);
      expect([...state.store.keys()].some((k) => k.startsWith('ledger:'))).toBe(false);
    });

    it('sequences the tab-meta of a tab rename the api made', async () => {
      const { room } = newRoom();
      const peer = join(room, 'p');
      const meta = { kind: 'tab-meta', tabId: 't1', patch: { name: 'Renamed' } };
      expect((await room.fetch(mutation(meta))).status).toBe(204);
      expect(received(peer).at(-1)).toMatchObject({ from: 'system', op: meta });
    });

    it(`sequences the ${item}-meta of a ${item} rename the api made, and refuses other kinds`, async () => {
      const { room } = newRoom();
      const peer = join(room, 'p');
      const meta = {
        kind: `${item}-meta`,
        name: 'Shop v2',
        tabs: [{ id: 't1', name: 'Main', orderIndex: 0 }],
      };
      expect((await room.fetch(mutation(meta))).status).toBe(204);
      expect(received(peer).at(-1)).toMatchObject({ from: 'system', op: meta });
      expect((await room.fetch(mutation({ kind: 'tab', tabId: 't1' }))).status).toBe(400);
    });

    it('never relays a changeset from a client socket', () => {
      const { room } = newRoom();
      const sender = join(room, 's');
      const peer = join(room, 'p');
      sendFrame(room, sender, { kind: 'op', op: changeset });
      expect(peer.sent).toEqual([]);
    });

    if (viewersHold) {
      it("answers every selection on the tab, any role, marking the agent owner's own", async () => {
        const { room } = newRoom();
        const owner = join(room, 'o', 'tag-owner');
        const viewer = join(room, 'v', null, 'view');
        join(room, 'idle');
        sendFrame(room, owner, {
          kind: 'op',
          op: { kind: 'select', elementId: 'a', tabId: 't1', elementIds: ['a', 'b'] },
        });
        sendFrame(room, viewer, {
          kind: 'op',
          op: { kind: 'select', elementId: 'c', tabId: 't1' },
        });
        await Promise.resolve();
        expect((await selections(room, 'tab=t1&person=tag-owner')).selections).toEqual([
          { elementIds: ['a', 'b'], name: 'Name o', color: '#abc', mine: true },
          { elementIds: ['c'], name: 'Name v', color: '#abc', mine: false },
        ]);
        expect((await selections(room, 'tab=t2&person=tag-owner')).selections).toEqual([]);
      });
    }

    if (components) {
      // docs/specs/009-elements/components.md "Sharing, collaboration and storage": a main the api stored is sequenced
      // for everybody, a tab-scoped session hears it only for a main its tab uses, and no client may send one.
      describe('a component op', () => {
        const main = {
          id: 'cmp-1',
          name: 'Header',
          width: 10,
          height: 10,
          elements: [],
          updatedAt: 1,
        };

        const op = { kind: 'component', component: main, tabIds: ['t1'] };

        function joinScoped(room: R, id: string, tabScope: string) {
          const ws = makeSocket();
          seat(room, ws, { role: 'edit', tabScope });
          sendFrame(room, ws, { kind: 'hello', participant: { id, name: id, color: '#abc' } });
          ws.sent.length = 0;
          return ws;
        }

        it('is sequenced for everybody, and for a scoped session only on a tab that uses it', async () => {
          const { room } = newRoom();
          const peer = join(room, 'p');
          const onTab = joinScoped(room, 's1', 't1');
          const offTab = joinScoped(room, 's2', 't2');
          expect((await room.fetch(mutation(op))).status).toBe(204);
          expect(received(peer).at(-1)).toMatchObject({ kind: 'op', from: 'system', op, seq: 1 });
          expect(received(onTab).at(-1)).toMatchObject({ op });
          expect(received(offTab).filter((m) => (m as { kind?: string }).kind === 'op')).toEqual(
            [],
          );
        });

        it('is never relayed from a client socket', () => {
          const { room } = newRoom();
          const sender = join(room, 's');
          const peer = join(room, 'p');
          sendFrame(room, sender, { kind: 'op', op });
          expect(peer.sent).toEqual([]);
        });

        // docs/specs/009-elements/components.md "Reads": a scoped session placing an instance of a main the item holds
        // that its tab does not use is dropped, so an unscoped peer never saves the main into its tab.
        it("drops a scoped session's op placing a main its tab does not use", () => {
          const { room, state } = newRoom();
          const db = new DatabaseSync(':memory:');
          db.exec(`CREATE TABLE components (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL);
               CREATE TABLE component_refs (tab_id TEXT NOT NULL, component_id TEXT NOT NULL,
                 PRIMARY KEY (tab_id, component_id));
               INSERT INTO components VALUES ('mine', '{}', 1), ('theirs', '{}', 1);
               INSERT INTO component_refs VALUES ('t1', 'mine'), ('t2', 'theirs');`);
          (state.storage as unknown as { sql: unknown }).sql = nodeItemSql(db);
          (room as TestRoom).schemaReady = true;
          const peer = join(room, 'p');
          const scoped = joinScoped(room, 's1', 't1');
          peer.sent.length = 0;
          const place = (id: string, componentId: string) => ({
            kind: 'el',
            tabId: 't1',
            op: {
              kind: 'add',
              at: 0,
              element: {
                id,
                type: 'shape',
                shape: 'instance',
                componentId,
                x: 0,
                y: 0,
                width: 10,
                height: 10,
              },
            },
          });
          const relayed = () =>
            receivedOf(peer, 'op').map(
              (m) => (m.op as unknown as { op: { element: { id: string } } }).op.element.id,
            );
          sendFrame(room, scoped, { kind: 'op', op: place('i1', 'mine') });
          sendFrame(room, scoped, { kind: 'op', op: place('i2', 'theirs') });
          sendFrame(room, scoped, {
            kind: 'op',
            op: {
              kind: 'el',
              tabId: 't1',
              op: { kind: 'patch', id: 'i1', set: { componentId: 'theirs' } },
            },
          });
          sendFrame(room, scoped, {
            kind: 'op',
            op: {
              kind: 'tab',
              tabId: 't1',
              tab: { id: 't1', elements: [place('i3', 'theirs').op.element] },
            },
          });
          // A main not stored yet (its make's PUT a moment behind) relays.
          sendFrame(room, scoped, { kind: 'op', op: place('i4', 'new-one') });
          expect(relayed()).toEqual(['i1', 'i4']);
          // An unscoped Editor places any main.
          const owner = join(room, 'o');
          sendFrame(room, owner, { kind: 'op', op: place('i5', 'theirs') });
          expect(relayed()).toEqual(['i1', 'i4', 'i5']);
        });
      });
    }

    if (!viewersHold) {
      // docs/specs/024-agents/agent-changesets.md "Held elements": a Viewer's selection holds nothing.
      it("answers the selections on the tab that hold, never a viewer's, marking the agent owner's own", async () => {
        const { room } = newRoom();
        const owner = join(room, 'o', 'tag-owner');
        const viewer = join(room, 'v', null, 'view');
        join(room, 'idle');
        sendFrame(room, owner, {
          kind: 'op',
          op: { kind: 'select', elementId: 'a', tabId: 't1', elementIds: ['a', 'b'] },
        });
        sendFrame(room, viewer, {
          kind: 'op',
          op: { kind: 'select', elementId: 'c', tabId: 't1' },
        });
        await Promise.resolve();
        expect((await selections(room, 'tab=t1&person=tag-owner')).selections).toEqual([
          { elementIds: ['a', 'b'], name: 'Name o', color: '#abc', mine: true },
        ]);
        expect((await selections(room, 'tab=t2&person=tag-owner')).selections).toEqual([]);
      });
    }

    it('forgets a selection when it clears or its socket closes', async () => {
      const { room, state } = newRoom();
      const a = join(room, 'a');
      const b = join(room, 'b');
      sendFrame(room, a, { kind: 'op', op: { kind: 'select', elementId: 'x', tabId: 't1' } });
      sendFrame(room, b, { kind: 'op', op: { kind: 'select', elementId: 'y', tabId: 't1' } });
      await Promise.resolve();
      sendFrame(room, a, { kind: 'op', op: { kind: 'select', elementId: null, tabId: 't1' } });
      room.webSocketClose(asWs(b));
      await Promise.resolve();
      expect(state.store.has(`selection:${presenceIdOf(a)}`)).toBe(false);
      expect(state.store.has(`selection:${presenceIdOf(b)}`)).toBe(false);
    });

    it('refuses a selections query without a tab', async () => {
      const { room } = newRoom();
      expect((await room.fetch(new Request('https://room/selections'))).status).toBe(400);
    });

    it('pins the verified person tag on the session from the upgrade, never from a client', () => {
      const { room } = newRoom();
      const ws = join(room, 'o', 'tag-owner');
      expect((ws.attachment as { personTag?: string }).personTag).toBe('tag-owner');
      sendFrame(room, ws, {
        kind: 'hello',
        participant: { id: 'o', name: 'O', color: '#000', personTag: 'forged' },
      });
      expect((ws.attachment as { personTag?: string }).personTag).toBe('tag-owner');
    });
  });

  describe(`${Store}Room agent presence (docs/specs/024-agents/agent-presence.md)`, () => {
    const body = (over: Record<string, unknown> = {}) => ({
      tokenId: 'tok_1',
      tabId: 't1',
      personTag: 'p-webber',
      shareCode: null,
      name: 'Webber',
      color: '#3b82f6',
      role: 'edit',
      status: 'adding payment service',
      focus: ['n3'],
      ttlMs: 30_000,
      mode: 'set',
      ...over,
    });

    const put = (room: R, b: unknown) =>
      room.fetch(new Request('https://room/presence', { method: 'PUT', body: JSON.stringify(b) }));

    const del = (room: R, query: string) =>
      room.fetch(new Request(`https://room/presence${query}`, { method: 'DELETE' }));

    const lastAgents = (ws: FakeSocket) => {
      const frames = ws.sent
        .map((s) => JSON.parse(s) as { kind: string; agents?: unknown[] })
        .filter((f) => f.kind === 'presence');
      return frames.at(-1)?.agents;
    };

    it('sends each session the agent with joins and self, apart from participants', async () => {
      const { room, state } = newRoom();
      const owner = makeSocket();
      const ada = makeSocket();
      seedSession(state, owner, presence('p-owner', 'edit'));
      (owner.attachment as { personTag?: string }).personTag = 'p-webber';
      seedSession(state, ada, presence('p-ada', 'edit'));
      const res = await put(room, body());
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ created: true });
      expect(lastAgents(ada)).toEqual([
        expect.objectContaining({
          name: 'Webber',
          status: 'adding payment service',
          focus: ['n3'],
          joins: ['p-owner'],
          person: 0,
        }),
      ]);
      expect(lastAgents(owner)).toEqual([expect.objectContaining({ joins: [], self: true })]);
      const frame = JSON.parse(ada.sent.at(-1)!) as { participants: { id: string }[] };
      expect(frame.participants.map((p) => p.id)).toEqual(['p-owner']);
      expect(ada.sent.at(-1)).not.toMatch(/tok_1|p-webber/);
    });

    it('refreshes without a frame, refuses a bad body, and clears with a frame', async () => {
      const { room, state } = newRoom();
      const ada = makeSocket();
      seedSession(state, ada, presence('p-ada', 'edit'));
      await put(room, body());
      const sent = ada.sent.length;
      expect((await put(room, body({ mode: 'refresh' }))).status).toBe(200);
      expect(ada.sent.length).toBe(sent);
      expect((await put(room, { tokenId: 'x' })).status).toBe(400);
      expect((await del(room, '?tab=t1')).status).toBe(400);
      expect(await (await del(room, '?token=tok_1&tab=t1')).json()).toEqual({ cleared: true });
      expect(lastAgents(ada)).toEqual([]);
      expect(await (await del(room, '?token=tok_1&tab=t1')).json()).toEqual({ cleared: false });
    });

    it('refuses a new entry past the room’s cap', async () => {
      const { room } = newRoom();
      for (let i = 0; i < 32; i += 1) await put(room, body({ tokenId: `tok_${i}` }));
      const full = await put(room, body({ tokenId: 'tok_over' }));
      expect(full.status).toBe(409);
      expect(await full.json()).toEqual({ error: 'agent_presence_full' });
    });

    it('arms the alarm at the earliest expiry, sweeps on it, and clears the alarm when nothing is left', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(1_000_000));
      const { room, state } = newRoom();
      const ada = makeSocket();
      seedSession(state, ada, presence('p-ada', 'edit'));
      await put(room, body({ ttlMs: 5_000 }));
      expect(state.alarms.at(-1)).toBe(1_005_000);
      vi.setSystemTime(new Date(1_006_000));
      await room.alarm();
      expect(lastAgents(ada)).toEqual([]);
      expect(state.alarms.at(-1)).toBeNull();
      vi.useRealTimers();
    });

    it('leaves an expired entry out of a frame before the alarm fires', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2_000_000));
      const { room, state } = newRoom();
      const ada = makeSocket();
      seedSession(state, ada, presence('p-ada', 'edit'));
      await put(room, body({ ttlMs: 1_000 }));
      vi.setSystemTime(new Date(2_002_000));
      room.broadcastPresence();
      expect(lastAgents(ada)).toEqual([]);
      vi.useRealTimers();
    });

    it(`clears every entry when the ${item} is trashed, and a link’s entries when it is revoked`, async () => {
      const { room, state } = newRoom();
      const ada = makeSocket();
      seedSession(state, ada, presence('p-ada', 'edit'), true);
      await put(room, body({ tokenId: 'tok_a', shareCode: 'CODE' }));
      await put(room, body({ tokenId: 'tok_b' }));
      const broadcast = (op: unknown) =>
        room.fetch(
          new Request('https://room/broadcast', { method: 'POST', body: JSON.stringify({ op }) }),
        );
      await broadcast({ kind: 'share-revoked', code: 'CODE' });
      expect(room.agents.live().map((r) => r.tokenId)).toEqual(['tok_b']);
      await broadcast({ kind: 'share-rescoped', code: 'OTHER' });
      expect(room.agents.live()).toHaveLength(1);
      await broadcast({ kind: `${item}-trashed` });
      expect(room.agents.live()).toEqual([]);
    });

    it('restores entries after a wake', async () => {
      const state = makeState();
      const room = makeRoom(state);
      await put(room, body());
      const woken = makeRoom(state);
      await Promise.resolve();
      await new Promise((r) => setTimeout(r, 0));
      expect(woken.agents.live().map((r) => r.tokenId)).toEqual(['tok_1']);
    });
  });
}
