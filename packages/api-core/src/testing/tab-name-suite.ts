import { afterEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import type { ItemNoun, StoreBinding, RouteBindings, SqliteD1 } from './bindings';

export function describeTabNameRoute(f: ItemNoun & StoreBinding & RouteBindings): void {
  const { item, sqliteD1, makeTestRouteContext, handleItems } = f;
  const store = f.store ?? item;
  const STORE = store.toUpperCase();

  // PUT /api/documents/:id/tabs/:tabId/name (docs/specs/024-agents/agent-changesets.md "Whole-tab
  // saves and tab renames"): the name only, advancing the tab's revision, relayed to the room as the
  // tab-meta an editor's own rename sends.

  function roomRecorder() {
    const bodies: unknown[] = [];
    const binding = {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async (_url: string, init?: RequestInit) => {
          bodies.push(init?.body ? sentJson(init) : null);
          return new Response(null, { status: 204 });
        },
      }),
    };
    return { bodies, binding };
  }

  const call = (
    db: SqliteD1,
    method: string,
    path: string,
    body?: unknown,
    owner = 'user_o',
    token = false,
  ) =>
    handleItems(
      makeTestRouteContext(method, path, {
        env: db.env,
        owner,
        accountUserId: token ? null : owner,
        verifiedUserId: owner,
        body,
        token: token ? { id: 'tok_1' } : null,
      }),
    );

  async function setUp() {
    const room = roomRecorder();
    const db = sqliteD1({ [`${STORE}_ROOM`]: room.binding });
    await call(db, 'POST', `/api/${item}s`, {
      id: 'D',
      name: 'Doc',
      tabs: [{ id: 't1', name: 'Board', elements: [] }],
    });
    return { db, room };
  }

  afterEach(() => vi.restoreAllMocks());

  describe('the tab rename route', () => {
    it('renames, advances the revision, relays tab-meta and logs, for a token too', async () => {
      const info = vi.spyOn(console, 'info').mockImplementation(() => {});
      const { db, room } = await setUp();
      const res = await call(
        db,
        'PUT',
        `/api/${item}s/D/tabs/t1/name`,
        { name: 'Payments' },
        'user_o',
        true,
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({
        tab: { id: 't1', name: 'Payments', [`${item}Id`]: 'D' },
      });
      expect(db.sql.prepare("SELECT name, rev FROM tabs WHERE id = 't1'").get()).toEqual({
        name: 'Payments',
        rev: 2,
      });
      expect(room.bodies).toContainEqual({
        op: { kind: 'tab-meta', tabId: 't1', patch: { name: 'Payments' } },
      });
      expect(info).toHaveBeenCalledWith('[changeset] tab-renamed', {
        [`${item}Id`]: 'D',
        tabId: 't1',
        rev: 2,
      });
    });

    it('caps an over-long name', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const { db } = await setUp();
      const res = await call(db, 'PUT', `/api/${item}s/D/tabs/t1/name`, { name: 'x'.repeat(500) });
      const { tab } = await res.json<{ tab: { name: string } }>();
      expect(tab.name.length).toBeLessThan(500);
    });

    it(`refuses a missing or blank name, a tab the ${item} lacks, and a stranger`, async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const { db } = await setUp();
      expect((await call(db, 'PUT', `/api/${item}s/D/tabs/t1/name`, { name: '  ' })).status).toBe(
        400,
      );
      expect((await call(db, 'PUT', `/api/${item}s/D/tabs/t1/name`, {})).status).toBe(400);
      expect((await call(db, 'PUT', `/api/${item}s/D/tabs/nope/name`, { name: 'A' })).status).toBe(
        404,
      );
      expect(
        (await call(db, 'PUT', `/api/${item}s/D/tabs/t1/name`, { name: 'A' }, 'user_x')).status,
      ).toBe(403);
    });

    // A tab's name is structure (docs/specs/013-workspace/tab-scoped-share-links.md): an editor whose
    // link opens only this tab may edit its content, never rename it.
    it('refuses a tab-scoped editor, even on its own tab', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const { db, room } = await setUp();
      const scoped = {
        item: 'D',
        level: 'edit' as const,
        tab: 't1',
        sub: 'user_v',
        team: null,
        exp: 2_000_000_000,
        shareCode: 'code1',
        token: 'g',
      };
      const res = await handleItems(
        makeTestRouteContext('PUT', `/api/${item}s/D/tabs/t1/name`, {
          env: db.env,
          owner: 'user_v',
          accountUserId: 'user_v',
          verifiedUserId: 'user_v',
          body: { name: 'Mine now' },
          grant: scoped,
        }),
      );
      expect(res.status).toBe(403);
      expect(db.sql.prepare("SELECT name FROM tabs WHERE id = 't1'").get()).toEqual({
        name: 'Board',
      });
      expect(room.bodies).not.toContainEqual(
        expect.objectContaining({ op: expect.objectContaining({ kind: 'tab-meta' }) as object }),
      );
    });
  });
}
