import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ParticipantPresence } from '@liveworkspace/api-schema/participants';
import {
  asWs,
  makeSocket,
  presence,
  received,
  receivedOf,
  sendFrame,
  storedPresence,
  type FakeSocket,
  type RoomKit,
  type TestRoom,
} from './room-kit';

// What an item's room sends to whom (docs/specs/015-api/api.md "Realtime model"): the api's broadcasts, the roster, the
// hello that forces a session's role, what outlives a hibernation, and a purge. A role a client could claim, or a
// revoked link's op that never arrived, would show nowhere else.
export function describeRoomFanout<R extends TestRoom>(
  kit: RoomKit<R>,
  f: {
    /** What every joining socket hears of the live build. */
    format: object;
    /** The storage keys a purge leaves behind. */
    keptAfterPurge: string[];
    MAX_TAB_ID_LEN: number;
    /** The category a session counts under (docs/specs/017-telemetry/telemetry.md). */
    counted: string;
  },
): void {
  const { item, store, makeRoom, makeState, newRoom, seedSession, namesFromHello } = kit;
  const { format, keptAfterPurge, counted, MAX_TAB_ID_LEN } = f;
  const Store = store[0]!.toUpperCase() + store.slice(1);
  describe(`${Store}Room /broadcast endpoint`, () => {
    it('fans the op out to every connected session with from: "system"', async () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      const b = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      seedSession(state, b, presence('p-b', 'view'));

      const res = await room.fetch(
        new Request('https://room/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ op: { kind: 'share-revoked', code: 'CODE-123' } }),
        }),
      );

      expect(res.status).toBe(204);
      expect(a.sent).toHaveLength(1);
      expect(b.sent).toHaveLength(1);
      // The `from: 'system'` stamp is what lets the live editor
      // distinguish a server-originated op from a peer's op; pinning it
      // here means a future refactor can't silently drop it.
      expect(received(a)[0]).toMatchObject({
        kind: 'op',
        from: 'system',
        op: { kind: 'share-revoked', code: 'CODE-123' },
      });
    });

    it('returns 400 when the body is not valid JSON', async () => {
      const { room } = newRoom();
      const res = await room.fetch(
        new Request('https://room/broadcast', { method: 'POST', body: 'not json at all' }),
      );
      expect(res.status).toBe(400);
    });

    it('returns 400 when the body parses but is missing the op field', async () => {
      const { room } = newRoom();
      const res = await room.fetch(
        new Request('https://room/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ somethingElse: true }),
        }),
      );
      expect(res.status).toBe(400);
    });

    it('sheds a dead socket rate entry when its send throws', () => {
      const { room, state } = newRoom();
      const live = makeSocket();
      const dead = makeSocket();
      dead.failSend = true;
      seedSession(state, live, presence('p-live'));
      seedSession(state, dead, presence('p-dead'));
      // Simulate an in-flight rate window for the dead peer: the entry must
      // not leak once its socket dies. (Under hibernation the connected set
      // itself is runtime-managed: getWebSockets() prunes closed sockets —
      // so the rate map is the only room-owned state left to reap.)
      room.opRates.set(asWs(dead), { count: 3, windowStart: Date.now() });

      room.broadcastSystemOp({ kind: 'share-revoked', code: 'X' });

      expect(live.sent).toHaveLength(1);
      expect(room.opRates.has(asWs(dead))).toBe(false);
    });
  });

  describe(`${Store}Room presence broadcast`, () => {
    // Each client must NOT receive its own entry: the broadcast presence id is a
    // fresh server-random (docs/specs/015-api/public-api-and-tokens.md §6), so a client can't recognise its own entry
    // by id to filter it: including it makes the user show up as a participant
    // twice (once here, once from the local self entry the editor always renders).
    it('sends each client the roster minus its own entry', () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      const b = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      seedSession(state, b, presence('p-b', 'view'));

      room.broadcastPresence();

      const ids = (s: FakeSocket) =>
        (
          JSON.parse(s.sent.at(-1)!) as { kind: string; participants: ParticipantPresence[] }
        ).participants.map((p) => p.id);
      expect(ids(a)).toEqual(['p-b']);
      expect(ids(b)).toEqual(['p-a']);
    });

    it('omits sessions that have not said hello yet (null presence)', () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      const b = makeSocket();
      seedSession(state, a, presence('p-a'));
      // Connected but no hello yet: invisible to peers and shows no one itself.
      seedSession(state, b, null);

      room.broadcastPresence();

      const aFrame = JSON.parse(a.sent.at(-1)!) as { participants: ParticipantPresence[] };
      const bFrame = JSON.parse(b.sent.at(-1)!) as { participants: ParticipantPresence[] };
      expect(aFrame.participants).toEqual([]);
      expect(bFrame.participants.map((p) => p.id)).toEqual(['p-a']);
    });

    it('excludes a departing socket from the roster it announces on close', () => {
      const { room, state } = newRoom();
      const leaver = makeSocket();
      const stayer = makeSocket();
      seedSession(state, leaver, presence('p-leaver', 'edit'));
      seedSession(state, stayer, presence('p-stayer', 'edit'));
      room.opRates.set(asWs(leaver), { count: 1, windowStart: Date.now() });

      // The runtime may not have pruned the closing socket from
      // getWebSockets() yet when webSocketClose fires (the fake never
      // prunes), so the room must exclude it explicitly.
      room.webSocketClose(asWs(leaver));

      const frame = JSON.parse(stayer.sent.at(-1)!) as { participants: ParticipantPresence[] };
      expect(frame.participants).toEqual([]);
      // The close handler is also the rate-map cleanup point.
      expect(room.opRates.has(asWs(leaver))).toBe(false);
    });
  });

  describe(`${Store}Room non-WebSocket upgrades`, () => {
    it('rejects plain HTTP requests on the WS path with 426', async () => {
      const { room } = newRoom();
      const res = await room.fetch(new Request('https://room/ws'));
      expect(res.status).toBe(426);
    });
  });

  if (namesFromHello) {
    describe(`${Store}Room repeat hello`, () => {
      // docs/specs/015-api/api.md "Realtime model": a hello that changes nothing on the roster sends nobody a new one,
      // so one socket at the frame-rate cap cannot make the room rebuild every roster; a real change still does.
      it('sends nobody a new roster for a repeat hello that changes nothing, and everyone one for a change', () => {
        const { room } = newRoom();
        const viewer = makeSocket();
        const peer = makeSocket();
        room.acceptSession(asWs(viewer), 'view');
        room.acceptSession(asWs(peer), 'edit');
        const hello = (ws: FakeSocket, name: string) =>
          sendFrame(room, ws, { kind: 'hello', participant: { id: 'x', name, color: '#000' } });
        hello(viewer, 'Vic');
        hello(peer, 'Pat');
        const rosters = () => [
          receivedOf(viewer, 'presence').length,
          receivedOf(peer, 'presence').length,
        ];
        const before = rosters();
        for (let i = 0; i < 20; i++) hello(viewer, 'Vic');
        expect(rosters()).toEqual(before);
        hello(viewer, 'Victor');
        expect(rosters()).toEqual([before[0]! + 1, before[1]! + 1]);
        expect(
          receivedOf(peer, 'presence')
            .at(-1)!
            .participants.map((p) => p.name),
        ).toEqual(['Victor']);
      });
    });
  }

  describe(`${Store}Room hello frame role forcing`, () => {
    it('overrides whatever role the client claims with the server-resolved role', () => {
      const { room } = newRoom();
      const ws = makeSocket();
      // The api worker forwards X-Verified-Role='view' when the visitor
      // joined with a view-only share code; the DO reads it at the upgrade,
      // pins it in the socket attachment, and stamps it onto presence
      // regardless of what the client claims below.
      room.acceptSession(asWs(ws), 'view');

      // Client tries to claim 'edit' (the spoof attempt that justified
      // the role-forcing in the first place).
      sendFrame(room, ws, {
        kind: 'hello',
        participant: { id: 'lying-peer', name: 'L', color: '#000', role: 'edit' },
      });

      const stored = storedPresence(ws);
      expect(stored?.role).toBe('view');
      // The client-claimed id is replaced by a server-assigned ephemeral id
      // (docs/specs/015-api/public-api-and-tokens.md §6), so the spoofed value never reaches presence.
      expect(stored?.id).not.toBe('lying-peer');
      expect(stored?.id).toBeTruthy();
    });

    it(`tells a joining socket the ${item} format number`, () => {
      // docs/specs/016-platform/new-version-prompt.md: a deploy restarts the room, so every editor
      // hears the server's number again on reconnect.
      const { room } = newRoom();
      const ws = makeSocket();
      room.acceptSession(asWs(ws), 'edit');
      sendFrame(room, ws, { kind: 'hello', participant: { id: 'p', name: 'P', color: '#000' } });
      const sent = ws.sent.map((f) => JSON.parse(f) as Record<string, unknown>);
      expect(sent).toContainEqual({ kind: 'format', ...format });
    });

    it('adds the live build id when the deploy set one', () => {
      // docs/specs/016-platform/stale-builds.md "Knowing which build is live".
      const room = makeRoom(makeState(), { BUILD_ID: 'abc123' });
      const ws = makeSocket();
      room.acceptSession(asWs(ws), 'edit');
      sendFrame(room, ws, { kind: 'hello', participant: { id: 'p', name: 'P', color: '#000' } });
      const sent = ws.sent.map((f) => JSON.parse(f) as Record<string, unknown>);
      expect(sent).toContainEqual({ kind: 'format', ...format, build: 'abc123' });
    });

    it('replaces the client participant id with a server-assigned ephemeral id', () => {
      const { room } = newRoom();
      const ws = makeSocket();
      // The DO assigns each session a fresh ephemeral presence id (docs/specs/015-api/public-api-and-tokens.md §6):
      // the real owner id is never broadcast, and a client can't impersonate
      // another peer because its claimed id is discarded.
      room.acceptSession(asWs(ws), 'edit');

      sendFrame(room, ws, {
        kind: 'hello',
        participant: { id: 'victim-peer-id', name: 'L', color: '#000' },
      });

      const stored = storedPresence(ws);
      expect(stored?.id).not.toBe('victim-peer-id');
      expect(stored?.id).toBeTruthy();
    });

    it('leaves role undefined when the upgrade carried no X-Verified-Role', () => {
      const { room } = newRoom();
      const ws = makeSocket();
      room.acceptSession(asWs(ws));

      sendFrame(room, ws, {
        kind: 'hello',
        participant: { id: 'p', name: 'P', color: '#fff', role: 'edit' },
      });

      const stored = storedPresence(ws);
      // Owner sessions (no share code, just X-Owner-Id match) intentionally
      // arrive with no verified role; the editor surfaces no peer badge
      // for them rather than defaulting to 'edit', so this null case
      // matters and is the reason `role` is optional on presence.
      expect(stored?.role).toBeUndefined();
    });

    if (namesFromHello) {
      it('clamps an oversized hello name so the attachment stays under the size limit', () => {
        const { room } = newRoom();
        const ws = makeSocket();
        room.acceptSession(asWs(ws), 'edit');

        // serializeAttachment enforces a small per-socket limit, so the room
        // length-clamps hello fields before persisting them. Without the
        // clamp a hostile hello could make the persist throw.
        sendFrame(room, ws, {
          kind: 'hello',
          participant: { id: 'p', name: 'x'.repeat(5000), color: '#fff' },
        });

        const stored = storedPresence(ws);
        expect(stored?.name).toHaveLength(120);
      });
    }

    it('forwards op messages to peers but never echoes back to the sender', () => {
      const { room } = newRoom();
      const sender = makeSocket();
      const peer = makeSocket();
      room.acceptSession(asWs(sender), 'edit');
      room.acceptSession(asWs(peer), 'view');

      // Sender introduces itself; the peer must already be in the connected
      // set (acceptSession admits it with a null presence) so the op handler
      // can find a recipient. The hello also registers `sender` properly so
      // the op handler can derive a non-null `from`.
      sendFrame(room, sender, {
        kind: 'hello',
        participant: { id: 'sender', name: 'S', color: '#abc' },
      });
      sendFrame(room, peer, {
        kind: 'hello',
        participant: { id: 'peer', name: 'P', color: '#def' },
      });

      // Reset captured frames AFTER the hello presence broadcasts so the
      // op assertions below don't conflate the two payload kinds.
      sender.sent.length = 0;
      peer.sent.length = 0;

      sendFrame(room, sender, { kind: 'op', op: { kind: 'cursor', tabId: 't', x: 1, y: 2 } });

      // Sender must not see its own op (echo would re-render its cursor
      // for itself, and worse, fight with whatever local-first state the
      // editor already applied optimistically).
      expect(sender.sent).toHaveLength(0);
      expect(peer.sent).toHaveLength(1);
      // `from` is the sender's server-assigned ephemeral id (not the claimed
      // 'sender'), so peers still get a stable per-session attribution key.
      const senderId = storedPresence(sender)?.id;
      expect(received(peer)[0]).toMatchObject({ kind: 'op', from: senderId });
      expect(senderId).not.toBe('sender');
    });

    it('ignores op messages from a session that never sent hello', () => {
      const { room } = newRoom();
      const ws = makeSocket();
      const peer = makeSocket();
      room.acceptSession(asWs(ws), 'edit');
      room.acceptSession(asWs(peer), 'edit');

      sendFrame(room, ws, { kind: 'op', op: { kind: 'cursor', tabId: 't', x: 0, y: 0 } });

      // Without a hello, the sender has no participant id, so the op
      // can't be attributed and gets dropped silently. Critical because
      // otherwise a malformed early frame could broadcast under a null
      // `from` and confuse every peer's presence-keyed handler.
      expect(peer.sent).toHaveLength(0);
    });
  });

  describe(`${Store}Room tab-focus presence echo`, () => {
    // A late joiner only gets the presence list, never the tab-focus ops
    // that fired before they connected. So the room must remember each
    // session's current tab and echo it in presence, or joiners default
    // existing peers to the first tab until they next switch (the bug).
    it("remembers a session's tab-focus and echoes it in later presence frames", () => {
      const { room } = newRoom();
      const a = makeSocket();
      room.acceptSession(asWs(a), 'edit');
      sendFrame(room, a, { kind: 'hello', participant: { id: 'p-a', name: 'A', color: '#abc' } });
      sendFrame(room, a, { kind: 'op', op: { kind: 'tab-focus', tabId: 'tab-2' } });

      // Persisted into the session ATTACHMENT (not memory) so future
      // broadcasts still carry it after a hibernation cycle.
      expect(storedPresence(a)?.tabId).toBe('tab-2');

      // A second peer joining triggers a presence broadcast; the frame it
      // receives must report A on tab-2, not the first-tab default.
      const b = makeSocket();
      room.acceptSession(asWs(b), 'edit');
      sendFrame(room, b, { kind: 'hello', participant: { id: 'p-b', name: 'B', color: '#def' } });
      // A's broadcast id is its server-assigned ephemeral id (docs/specs/015-api/public-api-and-tokens.md §6), not
      // the claimed 'p-a': find its row by the stored id.
      const aId = storedPresence(a)?.id;
      const aRow = receivedOf(b, 'presence')
        .at(-1)!
        .participants.find((p) => p.id === aId);
      expect(aRow?.tabId).toBe('tab-2');
    });

    // Side by side (docs/specs/007-editor/split-view.md "Presence"): the tab in the other pane rides the
    // same op, is remembered the same way, and clears when the split closes.
    it('remembers and clears the tab beside, clamped like tabId', () => {
      const { room } = newRoom();
      const a = makeSocket();
      room.acceptSession(asWs(a), 'edit');
      sendFrame(room, a, { kind: 'hello', participant: { id: 'p-a', name: 'A', color: '#abc' } });
      sendFrame(room, a, {
        kind: 'op',
        op: { kind: 'tab-focus', tabId: 'tab-1', besideTabId: 'tab-3' },
      });
      expect(storedPresence(a)?.besideTabId).toBe('tab-3');

      const b = makeSocket();
      room.acceptSession(asWs(b), 'edit');
      sendFrame(room, b, { kind: 'hello', participant: { id: 'p-b', name: 'B', color: '#def' } });
      const aId = storedPresence(a)?.id;
      const aRow = receivedOf(b, 'presence')
        .at(-1)!
        .participants.find((p) => p.id === aId);
      expect(aRow?.besideTabId).toBe('tab-3');

      sendFrame(room, a, { kind: 'op', op: { kind: 'tab-focus', tabId: 'tab-1' } });
      expect(storedPresence(a)?.besideTabId).toBeUndefined();

      sendFrame(room, a, {
        kind: 'op',
        op: { kind: 'tab-focus', tabId: 'tab-1', besideTabId: 'x'.repeat(5000) },
      });
      expect((storedPresence(a)?.besideTabId ?? '').length).toBeLessThanOrEqual(MAX_TAB_ID_LEN);
    });
  });

  describe(`${Store}Room hibernation survival`, () => {
    // The whole point of the hibernation migration: the runtime may evict
    // the DO between messages and re-construct it on the next frame. All
    // per-session state (ephemeral id, verified role, presence incl. the
    // remembered tab) must come back off the socket attachments; only the
    // rate window resets. Simulated here by building a SECOND ItemRoom
    // over the same state + sockets: exactly what a wake-from-hibernation
    // does: and asserting behaviour is unchanged.
    it('keeps identity, role, and tab across a simulated eviction', () => {
      const state = makeState();
      const before = makeRoom(state);
      const viewer = makeSocket();
      const editor = makeSocket();
      before.acceptSession(asWs(viewer), 'view');
      before.acceptSession(asWs(editor), 'edit');
      sendFrame(before, viewer, {
        kind: 'hello',
        participant: { id: 'v', name: 'V', color: '#111' },
      });
      sendFrame(before, editor, {
        kind: 'hello',
        participant: { id: 'e', name: 'E', color: '#222' },
      });
      sendFrame(before, editor, { kind: 'op', op: { kind: 'tab-focus', tabId: 'tab-9' } });
      const editorId = storedPresence(editor)?.id;

      // --- hibernation: in-memory state is gone, attachments survive ---
      const after = makeRoom(state);
      viewer.sent.length = 0;
      editor.sent.length = 0;

      // The viewer still can't inject a mutation op (verified role survived) ...
      sendFrame(after, viewer, { kind: 'op', op: { kind: 'tab', tabId: 't', tab: { id: 't' } } });
      expect(editor.sent).toHaveLength(0);
      // ... the editor still relays under the SAME ephemeral id ...
      sendFrame(after, editor, { kind: 'op', op: { kind: 'cursor', tabId: 't', x: 1, y: 2 } });
      expect(received(viewer).at(-1)).toMatchObject({ from: editorId });
      // ... and the remembered tab still reaches late joiners via presence.
      const joiner = makeSocket();
      after.acceptSession(asWs(joiner), 'edit');
      sendFrame(after, joiner, {
        kind: 'hello',
        participant: { id: 'j', name: 'J', color: '#333' },
      });
      // The presence frame by kind, not by position: a hello is also answered
      // with the cursor and format frames, so "the last frame" is not it.
      const frame = joiner.sent
        .map((raw) => JSON.parse(raw) as { kind: string; participants?: ParticipantPresence[] })
        .findLast((f) => f.kind === 'presence')!;
      expect(frame.participants!.find((p) => p.id === editorId)?.tabId).toBe('tab-9');
    });
  });

  describe(`${Store}Room multiplayer telemetry (docs/specs/017-telemetry/telemetry.md)`, () => {
    // A fake central telemetry service that records every event the room sends, as [category, action, type].
    function envWithRows(): { env: object; rows: unknown[][] } {
      const rows: unknown[][] = [];
      vi.stubGlobal('fetch', (_url: string, init: { body: string }) => {
        const { events } = JSON.parse(init.body) as {
          events: { category: string; action: string; type: string | null }[];
        };
        rows.push(...events.map((e) => [e.category, e.action, e.type]));
        return Promise.resolve(new Response(null, { status: 204 }));
      });
      return { env: { TELEMETRY_ENABLED: 'true', TELEMETRY_KEY: 'k' }, rows };
    }

    afterEach(() => vi.unstubAllGlobals());

    function join(room: R, name: string): FakeSocket {
      const ws = makeSocket();
      room.acceptSession(asWs(ws), 'edit');
      sendFrame(room, ws, { kind: 'hello', participant: { id: name, name, color: '#000' } });
      return ws;
    }

    const multiplayerRows = (rows: unknown[][]) =>
      rows.filter((r) => r[0] === counted && r[1] === 'Used' && r[2] === 'Multiplayer');

    it('counts a five-person session once, not once per participant', async () => {
      const { env, rows } = envWithRows();
      const room = makeRoom(makeState(), env);
      join(room, 'a');
      await Promise.resolve();
      expect(multiplayerRows(rows)).toHaveLength(0);
      for (const name of ['b', 'c', 'd', 'e']) join(room, name);
      await Promise.resolve();
      expect(multiplayerRows(rows)).toHaveLength(1);
    });

    it('counts a new session once the room has emptied and filled again', async () => {
      const { env, rows } = envWithRows();
      const state = makeState();
      const room = makeRoom(state, env);
      join(room, 'a');
      join(room, 'b');
      // Everybody leaves: the runtime drops closed sockets from the set.
      state.sockets.length = 0;
      join(room, 'c');
      join(room, 'd');
      await Promise.resolve();
      expect(multiplayerRows(rows)).toHaveLength(2);
    });

    it('writes nothing when telemetry is off', async () => {
      const { env, rows } = envWithRows();
      const room = makeRoom(makeState(), {
        ...env,
        TELEMETRY_ENABLED: undefined,
      });
      join(room, 'a');
      join(room, 'b');
      await Promise.resolve();
      expect(rows).toHaveLength(0);
    });
  });

  // docs/specs/012-collaboration/realtime-conflict-resolution.md "Keepalive": the runtime answers the client's ping
  // itself, so a keepalive never wakes the room.
  describe(`${Store}Room keepalive`, () => {
    afterEach(() => vi.unstubAllGlobals());

    it('asks the runtime to answer ping with pong', () => {
      class Pair {
        request: string;
        response: string;
        constructor(request: string, response: string) {
          this.request = request;
          this.response = response;
        }
      }
      vi.stubGlobal('WebSocketRequestResponsePair', Pair);
      const state = makeState();
      const setWebSocketAutoResponse = vi.fn();
      makeRoom({ ...state, setWebSocketAutoResponse });
      expect(setWebSocketAutoResponse).toHaveBeenCalledWith(new Pair('ping', 'pong'));
    });
  });

  // docs/specs/015-api/api.md "Purging a room": an item removed for good leaves nothing in its room.
  describe(`${Store}Room /purge`, () => {
    it('ends every session and drops everything stored, the ledger included', async () => {
      const { room, state } = newRoom();
      const ws = makeSocket() as FakeSocket & { closed?: [number, string] };
      (ws as unknown as { close: (code: number, reason: string) => void }).close = (
        code,
        reason,
      ) => {
        ws.closed = [code, reason];
      };
      seedSession(state, ws, presence('p-a', 'edit'));
      state.store.set('ledger:t1:el-1', { comments: [{ id: 'c1', text: 'private words' }] });
      expect(state.store.size).toBeGreaterThan(0);

      const res = await room.fetch(new Request('https://room/purge', { method: 'POST' }));

      expect(res.status).toBe(204);
      expect(ws.closed).toEqual([4004, `${item}-purged`]);
      expect([...state.store.keys()]).toEqual(keptAfterPurge);
      expect(state.alarms.at(-1)).toBeNull();
    });
  });
}
