import { describe, expect, it, vi } from 'vitest';
import type { Bound, ItemNoun, TestElement, TestEnv, TestTab } from './bindings';

type Merged = { tab: TestTab };

/** A product's room-client.ts. What it does not export is null. */
type RoomClient = {
  applyRoomLedger: Bound<[tab: TestTab, ledger: object | null], Merged>;
  fetchRoomLedger: Bound<
    [env: TestEnv, itemId: string, tabId: string, cursor: string | null],
    Promise<object | null>
  >;
  parseRoomCursor: Bound<[cursor: string], unknown>;
  broadcastShareOp: Bound<
    [env: TestEnv, itemId: string, op: { kind: 'share-revoked' | 'share-rescoped'; code: string }],
    Promise<unknown>
  > | null;
  relayElementDelta: Bound<
    [env: TestEnv, itemId: string, tabId: string, elementId: string, delta: object],
    Promise<boolean>
  > | null;
  relayChangeset: Bound<[env: TestEnv, itemId: string, op: object], Promise<boolean>>;
  relayTabRename: Bound<
    [env: TestEnv, itemId: string, tabId: string, name: string],
    Promise<boolean>
  >;
  readRoomSelections: Bound<
    [env: TestEnv, itemId: string, tabId: string, person: string | null, tag?: string],
    Promise<unknown>
  >;
  putAgentPresence: Bound<[env: TestEnv, write: object], Promise<unknown>>;
  deleteAgentPresence: Bound<
    [env: TestEnv, itemId: string, tokenId: string, tabId: string],
    Promise<boolean>
  >;
  refreshAgentPresence: Bound<[env: TestEnv, write: object], Promise<unknown>>;
  RoomUnavailableError: new (...args: never[]) => Error;
};

// The Worker's calls into an item's room as each product binds them (its room-client.ts, over
// @liveworkspace/api-kit/room-client): the ledger a save merges, and what is handed to the room.
export function describeRoomClient(
  f: ItemNoun & {
    client: RoomClient;
    /** The shape the saved tab holds: any the product still draws. */
    shape: string;
    /** What the product's ledger keeps of an element, in the case's own words, as the room answers it for `card`. */
    ledgerHolds: string;
    ledger: unknown;
    /** The one entry in it, and how the merged tab's entries are read. */
    ledgerId: string;
    mergedIds: Bound<[tab: TestTab], string[] | undefined>;
  },
): void {
  const { item, store = item, shape, ledgerHolds, ledger, ledgerId, mergedIds } = f;
  const {
    applyRoomLedger,
    fetchRoomLedger,
    parseRoomCursor,
    broadcastShareOp,
    relayElementDelta,
    relayChangeset,
    relayTabRename,
    readRoomSelections,
    putAgentPresence,
    deleteAgentPresence,
    refreshAgentPresence,
    RoomUnavailableError,
  } = f.client;
  const STORE = store.toUpperCase();
  const card: TestElement = {
    id: 'card',
    type: 'shape',
    shape,
    x: 0,
    y: 0,
    width: 100,
    height: 100,
  };

  const tab: TestTab = { id: 't1', name: 'T', elements: [card] };

  function envWith(fetch: (url: string, init?: RequestInit) => Promise<Response>) {
    const stubFetch = vi.fn(fetch);
    const env = {
      [`${STORE}_ROOM`]: {
        idFromName: (name: string) => name,
        get: () => ({ fetch: stubFetch }),
      },
    };
    return { env, stubFetch };
  }

  // The tab PUT's two halves, fetch then apply, as the route runs them.
  const mergeRoomLedger = async (env: TestEnv, itemId: string, t: TestTab, cursor: string | null) =>
    applyRoomLedger(t, await fetchRoomLedger(env, itemId, t.id, cursor));

  describe('the room ledger merge (docs/specs/012-collaboration/collab-race-hardening.md phase 3)', () => {
    it(`merges the room's ${ledgerHolds} the saver hadn't seen`, async () => {
      const { env, stubFetch } = envWith(async () => Response.json(ledger));
      const { tab: merged } = await mergeRoomLedger(env, 'd1', tab, 'ep:4');
      expect(mergedIds(merged)).toEqual([ledgerId]);
      expect(stubFetch.mock.calls[0]![0]).toBe('https://room/ledger?tab=t1&epoch=ep&since=4');
    });

    it('leaves a save with no cursor alone', async () => {
      const { env, stubFetch } = envWith(async () => Response.json(ledger));
      expect((await mergeRoomLedger(env, 'd1', tab, null)).tab).toBe(tab);
      expect(stubFetch).not.toHaveBeenCalled();
    });

    it(`asks the room of a personal ${item} too: every server-stored ${item} has one`, async () => {
      const { env, stubFetch } = envWith(async () => Response.json(ledger));
      await mergeRoomLedger(env, 'personal', tab, 'ep:4');
      expect(stubFetch).toHaveBeenCalledOnce();
    });

    it('saves unmerged when the room cannot answer', async () => {
      const { env } = envWith(async () => {
        throw new Error('room down');
      });
      expect((await mergeRoomLedger(env, 'd1', tab, 'ep:4')).tab).toBe(tab);
    });
  });

  describe('parseRoomCursor', () => {
    it('reads epoch:seq, including an epoch with its own colons', () => {
      expect(parseRoomCursor('a:b:12')).toEqual({ epoch: 'a:b', seq: 12 });
    });

    it('rejects anything else', () => {
      expect(parseRoomCursor('nope')).toBeNull();
      expect(parseRoomCursor('ep:-1')).toBeNull();
      expect(parseRoomCursor('ep:1.5')).toBeNull();
      expect(parseRoomCursor(':3')).toBeNull();
    });
  });

  if (broadcastShareOp) {
    // The worker telling a room a share link changed (docs/specs/013-workspace/tab-scoped-share-links.md): the
    // op reaches the room's broadcast endpoint, and a room that can't be reached
    // is logged, never thrown, because the D1 write it follows is the real change.
    describe('broadcastShareOp', () => {
      it(`posts the op to the ${item}'s room`, async () => {
        const { env, stubFetch } = envWith(async () => new Response(null, { status: 204 }));
        await broadcastShareOp(env, 'd1', { kind: 'share-rescoped', code: 'ABCD2345' });
        const [url, init] = stubFetch.mock.calls[0] as unknown as [string, RequestInit];
        expect(url).toBe('https://room/broadcast');
        expect(JSON.parse(init.body as string)).toEqual({
          op: { kind: 'share-rescoped', code: 'ABCD2345' },
        });
      });

      it('logs and carries on when the room cannot be reached', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { env } = envWith(async () => {
          throw new Error('room down');
        });
        await expect(
          broadcastShareOp(env, 'd1', { kind: 'share-revoked', code: 'ABCD2345' }),
        ).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalledWith(
          '[room-broadcast] share-revoked did not reach the room',
          'd1',
          expect.any(Error),
        );
        warn.mockRestore();
      });
    });
  }

  // The changeset relay and the held check's read (docs/specs/024-agents/agent-changesets.md "What
  // the room does").
  describe('relayChangeset', () => {
    const op = {
      kind: 'changeset' as const,
      tabId: 't1',
      id: 'cs_0000000001',
      rev: 2,
      prevRev: null,
      author: { name: 'Webber', color: '#0ea5e9' },
      counts: { added: 1, changed: 0, removed: 0 },
    };

    it(`posts one changeset op to the ${item}'s room`, async () => {
      const { env, stubFetch } = envWith(async () => new Response(null, { status: 204 }));
      expect(await relayChangeset(env, 'personal', op)).toBe(true);
      const [url, init] = stubFetch.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe('https://room/mutation');
      expect(JSON.parse(init.body as string)).toEqual({ op });
    });

    it('logs and answers false when the room refuses or cannot be reached', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const refused = envWith(async () => new Response('bad op', { status: 400 }));
      expect(await relayChangeset(refused.env, 'd1', op)).toBe(false);
      const down = envWith(async () => {
        throw new Error('room down');
      });
      expect(await relayChangeset(down.env, 'd1', op)).toBe(false);
      expect(warn).toHaveBeenCalledWith(
        '[changeset] relay-failed',
        expect.objectContaining({ [`${item}Id`]: 'd1', tabId: 't1', changesetId: 'cs_0000000001' }),
      );
      warn.mockRestore();
    });
  });

  describe('relayTabRename', () => {
    it("posts the tab-meta op an editor's own rename sends", async () => {
      const { env, stubFetch } = envWith(async () => new Response(null, { status: 204 }));
      await relayTabRename(env, 'd1', 't1', 'Renamed');
      const [url, init] = stubFetch.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe('https://room/mutation');
      expect(JSON.parse(init.body as string)).toEqual({
        op: { kind: 'tab-meta', tabId: 't1', patch: { name: 'Renamed' } },
      });
    });
  });

  describe('readRoomSelections', () => {
    it("asks for the tab's selections with the person tag", async () => {
      const selections = [{ elementIds: ['a'], name: 'Bea', color: '#f00', mine: false }];
      const { env, stubFetch } = envWith(async () => Response.json({ selections }));
      expect(await readRoomSelections(env, 'd1', 't1', 'tag1')).toEqual(selections);
      expect(stubFetch.mock.calls[0]![0]).toBe('https://room/selections?tab=t1&person=tag1');
    });

    it('answers null and logs when the room cannot answer', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { env } = envWith(async () => new Response('no', { status: 500 }));
      expect(await readRoomSelections(env, 'd1', 't1', null)).toBeNull();
      expect(warn).toHaveBeenCalledWith(
        '[changeset] selections-unreachable',
        expect.objectContaining({ [`${item}Id`]: 'd1', tabId: 't1' }),
      );
      expect(await readRoomSelections(env, 'd1', 't1', null, 'views')).toBeNull();
      expect(warn).toHaveBeenLastCalledWith(
        '[views] selections-unreachable',
        expect.objectContaining({ [`${item}Id`]: 'd1' }),
      );
      warn.mockRestore();
    });
  });

  describe('agent presence in the room (docs/specs/024-agents/blueprints/agent-presence.md "Room")', () => {
    const write = {
      [`${item}Id`]: 'd1',
      tokenId: 'tok_1',
      tabId: 't1',
      personTag: 'p',
      shareCode: null,
      name: 'Webber',
      color: '#000',
      role: 'edit' as const,
      status: null,
      focus: [],
      ttlMs: 30_000,
      mode: 'set' as const,
    };

    it('puts an entry, reads a full room, and throws when the room is unreachable', async () => {
      const answers = [
        Response.json({ expiresAt: 5, created: true }),
        Response.json({ error: 'agent_presence_full' }, { status: 409 }),
        new Response('x', { status: 500 }),
      ];
      const { env, stubFetch } = envWith(async () => answers.shift()!);
      expect(await putAgentPresence(env, write)).toEqual({ ok: true, expiresAt: 5, created: true });
      expect(JSON.parse(stubFetch.mock.calls[0]![1]!.body as string)).not.toHaveProperty(
        `${item}Id`,
      );
      expect(await putAgentPresence(env, write)).toEqual({
        ok: false,
        error: 'agent_presence_full',
      });
      await expect(putAgentPresence(env, write)).rejects.toBeInstanceOf(RoomUnavailableError);
      const down = envWith(async () => {
        throw new Error('gone');
      });
      await expect(putAgentPresence(down.env, write)).rejects.toThrow('room unavailable');
    });

    it('clears an entry by token and tab, throwing when the room cannot answer', async () => {
      const { env, stubFetch } = envWith(async () => Response.json({ cleared: true }));
      expect(await deleteAgentPresence(env, 'd1', 'tok 1', 't1')).toBe(true);
      expect(stubFetch.mock.calls[0]![0]).toBe('https://room/presence?token=tok%201&tab=t1');
      await expect(
        deleteAgentPresence(
          envWith(async () => new Response('', { status: 500 })).env,
          'd1',
          't',
          't',
        ),
      ).rejects.toBeInstanceOf(RoomUnavailableError);
      await expect(
        deleteAgentPresence(
          envWith(async () => {
            throw new Error('x');
          }).env,
          'd1',
          't',
          't',
        ),
      ).rejects.toBeInstanceOf(RoomUnavailableError);
    });

    it('refreshes for a changeset, swallowing a full or unreachable room', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const { env, stubFetch } = envWith(async () =>
        Response.json({ expiresAt: 5, created: false }),
      );
      const { mode: _m, status: _s, focus: _f, ttlMs: _t, ...refresh } = write;
      await refreshAgentPresence(env, refresh);
      expect(JSON.parse(stubFetch.mock.calls[0]![1]!.body as string)).toMatchObject({
        mode: 'refresh',
        ttlMs: 180_000,
        status: null,
        focus: [],
      });
      await refreshAgentPresence(
        envWith(async () => Response.json({}, { status: 409 })).env,
        refresh,
      );
      await refreshAgentPresence(
        envWith(async () => new Response('', { status: 500 })).env,
        refresh,
      );
      expect(warn.mock.calls.map((c): unknown => c[0])).toEqual([
        '[agent-presence] refresh refused',
        '[agent-presence] refresh failed',
      ]);
      warn.mockRestore();
    });
  });

  if (relayElementDelta) {
    describe('relayElementDelta (agent-presence PR26)', () => {
      it('relays the delta, and logs a room that refused it or could not be reached', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const delta = { kind: 'comment-resolve', resolved: true } as const;
        const ok = envWith(async () => new Response(null, { status: 204 }));
        expect(await relayElementDelta(ok.env, 'd1', 't1', 'a', delta)).toBe(true);
        expect(JSON.parse(ok.stubFetch.mock.calls[0]![1]!.body as string)).toEqual({
          op: { kind: 'el-delta', tabId: 't1', elementId: 'a', delta },
        });
        expect(
          await relayElementDelta(
            envWith(async () => new Response('bad op', { status: 400 })).env,
            'd1',
            't1',
            'a',
            delta,
          ),
        ).toBe(false);
        const down = envWith(async () => {
          throw new Error('gone');
        });
        expect(await relayElementDelta(down.env, 'd1', 't1', 'a', delta)).toBe(false);
        expect(warn.mock.calls).toEqual([
          [
            '[room-mutation] el-delta did not reach the room',
            { [`${item}Id`]: 'd1', tabId: 't1', delta: 'comment-resolve', error: 'status 400' },
          ],
          [
            '[room-mutation] el-delta did not reach the room',
            { [`${item}Id`]: 'd1', tabId: 't1', delta: 'comment-resolve', error: 'Error: gone' },
          ],
        ]);
        warn.mockRestore();
      });
    });
  }
}
