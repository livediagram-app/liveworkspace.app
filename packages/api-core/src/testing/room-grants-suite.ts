import { ROOM_ALARM_FLOOR_MS } from '@liveworkspace/api-kit/room-alarm';
import type { GrantClaims } from '@liveworkspace/index-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bound, CpuClock } from './bindings';

// A session holds the index's grant, which lapses after ten minutes (liveworkspace/docs/specs/004-index/one-explorer-contracts.md
// "Grants"): the room asks for a fresh one ROOM_GRANT_ASK_BEFORE_MS before, moves the lapse on when one comes, and
// drops the socket once it has lapsed. A revoked share link closes exactly the sockets it admitted.

const T0 = 1_800_000_000_000;

/** A socket as the room holds it. */
export type GrantSocket = {
  sent: string[];
  attachment: unknown;
  closed: { code: number; reason: string } | null;
  // 1 open, 2 closing, 3 closed: as the runtime's, a socket the room closed stays listed until its peer answers.
  readyState: number;
  send: (data: string) => void;
  serializeAttachment: (value: unknown) => void;
  deserializeAttachment: () => unknown;
  close: (code: number, reason: string) => void;
  accept: () => void;
};

export type GrantJoin = {
  role?: 'edit' | 'view';
  tab?: string | null;
  code?: string | null;
  expMs: number;
};

export type TestGrantRoom = {
  alarm: () => Promise<void>;
  fetch: (request: Request) => Promise<Response>;
  renewGrant: Bound<[ws: GrantSocket, ticket: unknown], Promise<void>>;
  revokeCodes: Bound<
    [item: string, codes: string[], reason?: 'revoked' | 'rescoped'],
    Promise<number>
  >;
  linkChanges: { changedSince: (code: string, since: number) => boolean };
};

export function describeRoomGrants(f: {
  cpu: CpuClock;
  /** The product's room, made over a Durable Object's state and an env. */
  makeRoom: Bound<[state: DurableObjectState, env: object], object>;
  /** Admits a socket to the item `P` with what the join asks for, as the product's room takes a session. */
  admit: (room: object, ws: WebSocket, join: GrantJoin) => void;
  setGrantVerifierForTests: Bound<
    [verify: ((token: string) => Promise<GrantClaims | null>) | null],
    unknown
  >;
  /** The product's own numbers (its api-schema). */
  schema: {
    ACCESS_CHANGED_CLOSE: number;
    GRANT_LAPSED_CLOSE: number;
    ROOM_FULL_CLOSE: number;
    ROOM_MAX_CONNECTIONS: number;
    ROOM_GRANT_ASK_BEFORE_MS: number;
  };
  /** Whether a session says that an account holds it, so its picture reaches the roster. */
  accountSessions: boolean;
  /** Whether admitting a session is what turns connection 101 away. livediagram, livehuddle and liveplanner turn the
   *  upgrade away before there is a session, which their own room tests cover. */
  fullOnAdmit: boolean;
}): void {
  function start() {
    const sockets: GrantSocket[] = [];
    const alarms: number[] = [];
    const store = new Map<string, unknown>();
    const state = {
      id: { name: 'P', toString: () => 'P' },
      acceptWebSocket: (ws: GrantSocket) => void sockets.push(ws),
      getWebSockets: () => sockets.filter((s) => s.readyState !== 3),
      storage: {
        get: async (key: string) => store.get(key),
        put: async (key: string, value: unknown) => void store.set(key, value),
        delete: async (key: string) => store.delete(key),
        list: async ({ prefix }: { prefix: string }) =>
          new Map([...store].filter(([key]) => key.startsWith(prefix))),
        setAlarm: async (at: number) => void alarms.push(at),
        deleteAlarm: async () => {},
        deleteAll: async () => store.clear(),
      },
      blockConcurrencyWhile: async (fn: () => Promise<void>) => fn(),
      waitUntil: () => {},
    };
    const room = f.makeRoom(state as unknown as DurableObjectState, {
      INDEX_KEY: 'k',
    }) as TestGrantRoom;
    const join = (opts: GrantJoin) => {
      const ws: GrantSocket = {
        sent: [],
        attachment: null,
        closed: null,
        readyState: 1,
        send: (data) => void ws.sent.push(data),
        serializeAttachment: (value) => void (ws.attachment = value),
        deserializeAttachment: () => ws.attachment,
        close: (code, reason) => {
          ws.closed = { code, reason };
          ws.readyState = 2;
        },
        accept: () => {},
      };
      f.admit(room, ws as unknown as WebSocket, opts);
      return ws;
    };
    return { room, join, alarms };
  }

  const kinds = (ws: GrantSocket) =>
    ws.sent.map((raw) => (JSON.parse(raw) as { kind: string }).kind);

  // A stand-in for the index's signature: `G.<claims>`.
  const grant = (claims: Partial<GrantClaims>) =>
    `G.${btoa(JSON.stringify({ item: 'P', sub: 'user_a', level: 'edit', tab: null, team: null, exp: 0, ...claims }))}`;

  describe('grants in the room', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(T0);
      vi.spyOn(console, 'info').mockImplementation(() => {});
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      f.setGrantVerifierForTests(async (token) =>
        token.startsWith('G.') ? (JSON.parse(atob(token.slice(2))) as GrantClaims) : null,
      );
    });
    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
      f.setGrantVerifierForTests(null);
    });

    describe('a session grant', () => {
      it('is asked to renew once, inside the window, and dropped once it lapses', async () => {
        const { room, join } = start();
        const ws = join({ expMs: T0 + 600_000 });

        await room.alarm();
        expect(kinds(ws)).not.toContain('grant-renew');

        vi.setSystemTime(T0 + 600_000 - f.schema.ROOM_GRANT_ASK_BEFORE_MS);
        await room.alarm();
        await room.alarm();
        expect(kinds(ws).filter((k) => k === 'grant-renew')).toHaveLength(1);
        expect(ws.closed).toBeNull();

        vi.setSystemTime(T0 + 600_000);
        await room.alarm();
        expect(ws.closed).toEqual({ code: f.schema.GRANT_LAPSED_CLOSE, reason: 'grant-lapsed' });
      });

      it('moves the lapse on with a fresh grant saying the same', async () => {
        const { room, join } = start();
        const ws = join({ expMs: T0 + 600_000 });
        vi.setSystemTime(T0 + 590_000);
        await room.alarm();

        await room.renewGrant(ws, grant({ exp: (T0 + 1_200_000) / 1000 }));

        vi.setSystemTime(T0 + 600_000);
        await room.alarm();
        expect(ws.closed).toBeNull();
        expect(ws.attachment).toMatchObject({ grantExp: T0 + 1_200_000, renewAsked: false });
      });

      it("takes the item's owner and team from a fresh grant, and from no refused one", async () => {
        const { room, join } = start();
        const takeHead = vi
          .spyOn(room as TestGrantRoom & { takeHead: (g: unknown) => Promise<void> }, 'takeHead')
          .mockResolvedValue();
        const ws = join({ expMs: T0 + 600_000 });
        await room.renewGrant(ws, 'forged');
        expect(takeHead).not.toHaveBeenCalled();
        await room.renewGrant(
          ws,
          grant({ owner: 'user_b', team: 'team_t', exp: (T0 + 1_200_000) / 1000 }),
        );
        expect(takeHead).toHaveBeenCalledWith(
          expect.objectContaining({ owner: 'user_b', team: 'team_t' }),
        );
      });

      it('ends the session when the fresh grant says something else (a level or tab changed)', async () => {
        const { room, join } = start();
        const ws = join({ expMs: T0 + 600_000 });
        await room.renewGrant(ws, grant({ level: 'view', exp: (T0 + 1_200_000) / 1000 }));
        expect(ws.closed?.code).toBe(f.schema.ACCESS_CHANGED_CLOSE);
      });

      it('ignores a forged grant and one for another document: the old one still lapses', async () => {
        const { room, join } = start();
        const ws = join({ expMs: T0 + 600_000 });
        await room.renewGrant(ws, 'forged');
        await room.renewGrant(ws, grant({ item: 'other', exp: (T0 + 1_200_000) / 1000 }));
        expect(ws.attachment).toMatchObject({ grantExp: T0 + 600_000 });
        vi.setSystemTime(T0 + 600_000);
        await room.alarm();
        expect(ws.closed?.code).toBe(f.schema.GRANT_LAPSED_CLOSE);
      });

      // A lapsed session whose peer never answers the close (a laptop asleep) stays in getWebSockets(), still holding
      // the lapsed grant. Counting it re-armed the alarm in the past, and the alarm fired back to back for hours.
      it('lets a lapsed session go: a closed socket still listed never re-arms the alarm in the past', async () => {
        const { room, join, alarms } = start();
        const ws = join({ expMs: T0 + 600_000 });
        vi.setSystemTime(T0 + 600_000);
        await room.alarm();
        expect(ws.closed?.code).toBe(f.schema.GRANT_LAPSED_CLOSE);
        expect(ws.readyState).toBe(2);

        alarms.length = 0;
        ws.closed = null;
        await room.alarm();
        expect(ws.closed).toBeNull();
        expect(alarms.filter((at) => at <= Date.now())).toEqual([]);
      });
    });

    describe('a room full of sessions', () => {
      // The alarm walks every socket, and each `grant` frame is checked: both stay well inside a frame's budget for a
      // full room (measured at 1,000 sessions before the cap: ~1-3 ms per sweep, ~40-180 ms for 1,000 renewals).
      it('asks, renews and lapses a full room within budget', async () => {
        const { room, join } = start();
        const sockets = Array.from({ length: f.schema.ROOM_MAX_CONNECTIONS }, () =>
          join({ expMs: T0 + 600_000 }),
        );
        vi.setSystemTime(T0 + 590_000);
        let t = f.cpu.cpuNowMs();
        await room.alarm();
        expect(f.cpu.cpuNowMs() - t).toBeLessThan(f.cpu.cpuBudgetMs(250));
        expect(sockets.every((ws) => kinds(ws).includes('grant-renew'))).toBe(true);

        const fresh = grant({ exp: (T0 + 1_200_000) / 1000 });
        t = f.cpu.cpuNowMs();
        for (const ws of sockets) await room.renewGrant(ws, fresh);
        expect(f.cpu.cpuNowMs() - t).toBeLessThan(f.cpu.cpuBudgetMs(2000));

        vi.setSystemTime(T0 + 1_200_000);
        t = f.cpu.cpuNowMs();
        await room.alarm();
        expect(f.cpu.cpuNowMs() - t).toBeLessThan(f.cpu.cpuBudgetMs(250));
        expect(sockets.every((ws) => ws.closed?.code === f.schema.GRANT_LAPSED_CLOSE)).toBe(true);
      });

      // docs/specs/015-api/api.md "Room size": one more than f.schema.ROOM_MAX_CONNECTIONS is turned away with a close code
      // the editor can show, and a place that frees up is taken again.
      it.runIf(f.fullOnAdmit)(
        'turns connection 101 away as full, and admits again once someone leaves',
        () => {
          const info = vi.spyOn(console, 'info').mockImplementation(() => {});
          const { join } = start();
          const sockets = Array.from({ length: f.schema.ROOM_MAX_CONNECTIONS }, () =>
            join({ expMs: T0 + 600_000 }),
          );
          expect(sockets.every((ws) => ws.closed === null)).toBe(true);

          const extra = join({ expMs: T0 + 600_000 });
          expect(extra.closed).toEqual({ code: f.schema.ROOM_FULL_CLOSE, reason: 'room-full' });
          expect(info).toHaveBeenCalledWith('[room] full', {
            connections: f.schema.ROOM_MAX_CONNECTIONS,
          });

          sockets[0]!.close(1000, 'bye');
          sockets[0]!.readyState = 3; // its peer answered: the runtime drops it
          expect(join({ expMs: T0 + 600_000 }).closed).toBeNull();
        },
      );
    });

    describe('a revoked share link', () => {
      it('closes the sockets it admitted, and no other', async () => {
        const { room, join } = start();
        const owner = join({ expMs: T0 + 600_000 });
        const visitor = join({ role: 'view', code: 'CODE2345', expMs: T0 + 600_000 });
        const other = join({ role: 'view', code: 'OTHER234', expMs: T0 + 600_000 });

        const closed = await room.revokeCodes('P', ['CODE2345']);

        expect(closed).toBe(1);
        expect(visitor.closed).not.toBeNull();
        expect(owner.closed).toBeNull();
        expect(other.closed).toBeNull();
      });

      it('closes them too when the link is rescoped, so its visitors reload into what it now opens', async () => {
        const { room, join } = start();
        const owner = join({ expMs: T0 + 600_000 });
        const visitor = join({ role: 'view', code: 'CODE2345', expMs: T0 + 600_000 });

        const closed = await room.revokeCodes('P', ['CODE2345'], 'rescoped');

        expect(closed).toBe(1);
        expect(visitor.closed).not.toBeNull();
        expect(owner.closed).toBeNull();
      });

      it('notes when the link changed, so a join on a grant signed before it is turned away', async () => {
        const { room } = start();
        await room.revokeCodes('P', ['CODE2345'], 'rescoped');
        expect(room.linkChanges.changedSince('CODE2345', T0 - 400)).toBe(true);
        expect(room.linkChanges.changedSince('CODE2345', T0 + 1)).toBe(false);
        // Another link's visitors join as before.
        expect(room.linkChanges.changedSince('OTHER234', T0 - 400)).toBe(false);
      });
    });

    // A time already due must never fire the alarm back to back (liveworkspace/docs/specs/002-architecture/architecture.md
    // "A Durable Object's alarm"): the room arms it a second from now instead.
    describe('the room alarm', () => {
      it('arms a time stuck in the past a second from now, never at once', async () => {
        const { room, join, alarms } = start();
        const ws = join({ expMs: T0 + 600_000 });
        // A socket that stays open after the room closes it (a bug of the kind that once looped the alarm): its lapsed
        // grant stays due, in the past, on every arm.
        ws.close = (code, reason) => void (ws.closed = { code, reason });
        vi.setSystemTime(T0 + 600_000);
        await room.alarm();
        expect(ws.closed?.code).toBe(f.schema.GRANT_LAPSED_CLOSE);
        expect(alarms.at(-1)).toBe(T0 + 600_000 + ROOM_ALARM_FLOOR_MS);

        // Still stuck when that alarm fires a second later: the next waits another second, never at once.
        vi.setSystemTime(T0 + 600_000 + ROOM_ALARM_FLOOR_MS);
        await room.alarm();
        expect(alarms.at(-1)).toBe(T0 + 600_000 + 2 * ROOM_ALARM_FLOOR_MS);
      });
    });

    // liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures": the api says who holds an account.
    describe.runIf(f.accountSessions)('a session an account holds', () => {
      it('is known as one from its upgrade, so its picture reaches the roster', async () => {
        const { room } = start();
        let attachment: unknown = null;
        const server = { serializeAttachment: (value: unknown) => void (attachment = value) };
        vi.stubGlobal(
          'WebSocketPair',
          class {
            0 = {};
            1 = server;
          },
        );
        for (const [header, account] of [
          ['1', true],
          ['0', false],
        ] as const) {
          const request = new Request('https://room/ws', {
            headers: {
              Upgrade: 'websocket',
              'X-Verified-Role': 'edit',
              'X-Verified-Account': header,
            },
          });
          // Node has no 101 answer: the session is admitted before it is made.
          await room.fetch(request).catch(() => null);
          expect(attachment).toMatchObject({ verifiedRole: 'edit', account });
        }
        vi.unstubAllGlobals();
      });
    });
  });
}
