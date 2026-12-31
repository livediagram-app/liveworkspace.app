import { describe, expect, it, vi } from 'vitest';
import type { Bound } from './bindings';

import {
  asWs,
  makeSocket,
  presence,
  sendFrame,
  type FakeSocket,
  type RoomKit,
  type TestRoom,
} from './room-kit';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

/** A room with a baton to hold, and a cap on its sessions. */
export type FacilitatedRoom = TestRoom & {
  facilitator: { holder: string | null };
  turnAwayIfFull: Bound<[ws: WebSocket], boolean>;
};

// The facilitator's baton (docs/specs/012-collaboration/facilitator.md), and how many sessions a room admits.
export function describeRoomFacilitator<R extends FacilitatedRoom>(
  kit: RoomKit<R>,
  f: { ROOM_MAX_CONNECTIONS: number; ROOM_FULL_CLOSE: number },
): void {
  const { store, newRoom, seedSession } = kit;
  const Store = store[0]!.toUpperCase() + store.slice(1);
  const { ROOM_MAX_CONNECTIONS, ROOM_FULL_CLOSE } = f;
  const frames = (ws: FakeSocket) => ws.sent.map((s) => JSON.parse(s) as Record<string, unknown>);

  const facFrames = (ws: FakeSocket) => frames(ws).filter((f) => f.kind === 'facilitator');

  describe(`${Store}Room facilitator`, () => {
    it('hands the baton to an editor who claims it, and the token to them alone', () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      const b = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      seedSession(state, b, presence('p-b', 'edit'));

      sendFrame(room, a, { kind: 'facilitator', action: 'claim' });

      // Everybody learns who holds it...
      expect(facFrames(b)).toEqual([
        { kind: 'facilitator', holder: 'p-a', reason: 'claim', by: 'p-a' },
      ]);
      // ...and only the holder is ever sent the token, which is the whole
      // security model: no other socket can present it later.
      const mine = facFrames(a);
      expect(mine.at(-1)).toMatchObject({ holder: 'p-a', token: expect.any(String) as unknown });
      expect(JSON.stringify(b.sent)).not.toContain(String(mine.at(-1)!.token));
    });

    it('refuses a view-role claim', () => {
      const { room, state } = newRoom();
      const v = makeSocket();
      seedSession(state, v, presence('p-v', 'view'));
      sendFrame(room, v, { kind: 'facilitator', action: 'claim' });
      expect(facFrames(v)).toEqual([]);
    });

    it('refuses a second editor but lets the owner take it back', () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      const b = makeSocket();
      const o = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      seedSession(state, b, presence('p-b', 'edit'));
      seedSession(state, o, presence('p-o', 'edit'), true);

      sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
      sendFrame(room, b, { kind: 'facilitator', action: 'claim' });
      expect(facFrames(b).filter((f) => f.holder === 'p-b')).toEqual([]);

      sendFrame(room, o, { kind: 'facilitator', action: 'claim' });
      expect(facFrames(b).at(-1)).toMatchObject({ holder: 'p-o', reason: 'claim' });
    });

    it('leaves every other op alone: the baton is not an edit permission', () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      const b = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      seedSession(state, b, presence('p-b', 'edit'));
      sendFrame(room, a, { kind: 'facilitator', action: 'claim' });

      sendFrame(room, b, { kind: 'op', op: { kind: 'el', tabId: 't', ops: [] } });
      expect(frames(a).some((f) => f.kind === 'op')).toBe(true);
    });

    it('tells a holder their own state frame carries the token', () => {
      // Without it the holder's own client would read "somebody else is
      // facilitating" off its own baton: a client cannot recognise its presence
      // id, so the token is the only thing that says the baton is theirs.
      const { room, state } = newRoom();
      const a = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
      const token = facFrames(a).at(-1)!.token as string;

      sendFrame(room, a, { kind: 'hello', participant: presence('p-a', 'edit') });
      expect(facFrames(a).at(-1)).toMatchObject({ holder: 'p-a', reason: 'state', token });
    });

    it('announces nothing when a refresh brings the baton home', async () => {
      // A reload is not an event. Everybody's badge still has to follow the new
      // presence id, so the frame goes out: as state, which nobody toasts.
      const { room, state } = newRoom();
      const a = makeSocket();
      const b = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      seedSession(state, b, presence('p-b', 'edit'));
      sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
      const token = facFrames(a).at(-1)!.token as string;
      const before = facFrames(b).length;

      const back = makeSocket();
      seedSession(state, back, presence('p-a2', 'edit'));
      sendFrame(room, back, {
        kind: 'hello',
        participant: presence('p-a2', 'edit'),
        facilitatorToken: token,
      });
      expect(facFrames(b).slice(before)).toEqual([
        { kind: 'facilitator', holder: 'p-a2', reason: 'state' },
      ]);
    });

    it('refuses a token whose grace period ran out while the room slept', async () => {
      // The alarm is what normally releases it, and an alarm needs a room. If
      // the DO was evicted first, the next read is what has to notice.
      const { room, state } = newRoom();
      const a = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
      const token = facFrames(a).at(-1)!.token as string;
      room.webSocketClose(asWs(a));

      vi.setSystemTime(new Date(Date.now() + 91_000));
      const back = makeSocket();
      seedSession(state, back, presence('p-a2', 'edit'));
      sendFrame(room, back, {
        kind: 'hello',
        participant: presence('p-a2', 'edit'),
        facilitatorToken: token,
      });
      expect(room.facilitator.holder).toBeNull();
      expect(facFrames(back).at(-1)).toMatchObject({ holder: null, reason: 'state' });
      vi.useRealTimers();
    });

    it('gives a refreshing holder their baton back when they present the token', () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
      const token = facFrames(a).at(-1)!.token as string;

      // The refresh: a brand new socket, a brand new presence id, and the one
      // thing that survived in sessionStorage.
      const back = makeSocket();
      seedSession(state, back, presence('p-a2', 'edit'));
      sendFrame(room, back, {
        kind: 'hello',
        participant: presence('p-a2', 'edit'),
        facilitatorToken: token,
      });
      expect(facFrames(back).at(-1)).toMatchObject({ holder: 'p-a2', token });
    });

    it('ignores a token somebody else guessed', () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      const thief = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      seedSession(state, thief, presence('p-t', 'edit'));
      sendFrame(room, a, { kind: 'facilitator', action: 'claim' });

      sendFrame(room, thief, {
        kind: 'hello',
        participant: presence('p-t', 'edit'),
        facilitatorToken: 'not-the-token',
      });
      // They are told the state, and it is not them.
      expect(facFrames(thief).at(-1)).toMatchObject({ holder: 'p-a', reason: 'state' });
    });

    it('tells a joiner who is facilitating without announcing anything', () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      sendFrame(room, a, { kind: 'facilitator', action: 'claim' });

      const late = makeSocket();
      seedSession(state, late, presence('p-l', 'edit'));
      sendFrame(room, late, { kind: 'hello', participant: presence('p-l', 'edit') });
      expect(facFrames(late)).toEqual([{ kind: 'facilitator', holder: 'p-a', reason: 'state' }]);
    });

    it('starts a grace clock when the holder leaves, and releases when it fires', async () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      const b = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      seedSession(state, b, presence('p-b', 'edit'));
      sendFrame(room, a, { kind: 'facilitator', action: 'claim' });

      room.webSocketClose(asWs(a));
      // Still theirs: a refresh and a dropped connection look identical here.
      expect(state.alarms).toHaveLength(1);
      expect(room.facilitator.holder).toBe('p-a');

      vi.setSystemTime(new Date(Date.now() + 91_000));
      await room.alarm();
      expect(room.facilitator.holder).toBeNull();
      expect(facFrames(b).at(-1)).toMatchObject({ holder: null, reason: 'left' });
      vi.useRealTimers();
    });

    it('does nothing on an alarm whose holder came back', async () => {
      const { room, state } = newRoom();
      const a = makeSocket();
      seedSession(state, a, presence('p-a', 'edit'));
      sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
      const token = facFrames(a).at(-1)!.token as string;
      room.webSocketClose(asWs(a));

      const back = makeSocket();
      seedSession(state, back, presence('p-a2', 'edit'));
      sendFrame(room, back, {
        kind: 'hello',
        participant: presence('p-a2', 'edit'),
        facilitatorToken: token,
      });

      await room.alarm();
      expect(room.facilitator.holder).toBe('p-a2');
    });
  });

  // docs/specs/015-api/api.md "A room holds at most 100 connections".
  describe(`${Store}Room capacity`, () => {
    const upgrade = () => {
      const server = { accept: vi.fn(), close: vi.fn() };
      return { server, ws: server as unknown as WebSocket };
    };

    it('admits up to ROOM_MAX_CONNECTIONS and turns the next one away with ROOM_FULL_CLOSE', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { room, state } = newRoom();
      for (let i = 0; i < ROOM_MAX_CONNECTIONS - 1; i++) seedSession(state, makeSocket(), null);
      const last = upgrade();
      expect(room.turnAwayIfFull(last.ws)).toBe(false);
      expect(last.server.close).not.toHaveBeenCalled();
      seedSession(state, makeSocket(), null);
      const over = upgrade();
      expect(room.turnAwayIfFull(over.ws)).toBe(true);
      expect(over.server.accept).toHaveBeenCalled();
      expect(over.server.close).toHaveBeenCalledWith(ROOM_FULL_CLOSE, 'room-full');
      // Never admitted: the room still holds exactly the cap.
      expect(state.getWebSockets()).toHaveLength(ROOM_MAX_CONNECTIONS);
    });

    it('counts its sockets in well under a millisecond at the cap (it runs on every upgrade)', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { room, state } = newRoom();
      for (let i = 0; i < ROOM_MAX_CONNECTIONS; i++) seedSession(state, makeSocket(), null);
      const n = 1000;
      const start = cpuNowMs();
      for (let i = 0; i < n; i++) room.turnAwayIfFull(upgrade().ws);
      expect((cpuNowMs() - start) / n).toBeLessThan(cpuBudgetMs(1));
    });
  });
}
