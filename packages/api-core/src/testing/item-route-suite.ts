import type { ItemGrant } from '@liveworkspace/index-app';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  Bound,
  CpuClock,
  ItemNoun,
  RouteBindings,
  SqliteD1,
  TestElement,
  TestRouteOptions,
  TestTab,
} from './bindings';

// An item's own routes on the index's grants (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"): an item
// answers whoever holds a grant on it, as the grant says (level, tab), and answers anyone else as missing. Real SQLite,
// whose stand-in index grants as the real one does: the owner and the item's team edit, a share link grants its level on
// its tab.

export type ItemRouteBindings<Store extends SqliteD1 = SqliteD1> = ItemNoun &
  RouteBindings & {
    sqliteD1: Bound<[base?: object], Store>;
    /** Makes a share link, for one tab if one is named. */
    shareLink: Bound<
      [
        db: SqliteD1,
        itemId: string,
        code: string,
        level: 'view' | 'participate' | 'edit',
        tabId?: string,
      ],
      unknown
    >;
    /** A shape the product draws. */
    shape: string;
  };

export type RouteItem = {
  id: string;
  name: string;
  ownerId: string;
  teamId: string | null;
  presentation?: string | null;
  tabs: TestTab[];
  [field: string]: unknown;
};

/** An item's routes over a store of its own, as its owner reaches them unless a request says otherwise. */
export function itemRoute<Store extends SqliteD1>(f: ItemRouteBindings<Store>) {
  const { item } = f;
  const store = f.store ?? item;

  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  const box = (id: string): TestElement => ({
    id,
    type: 'shape',
    shape: f.shape,
    x: 0,
    y: 0,
    width: 100,
    height: 60,
  });
  const call = (
    db: SqliteD1,
    method: string,
    path: string,
    opts: TestRouteOptions & { community?: unknown } = {},
  ) =>
    f.handleItems(f.makeTestRouteContext(method, path, { env: db.env, owner: 'owner', ...opts }));
  /** The item `P` with a tab that holds something and one that is empty, in a team if one is named. */
  async function seeded(db = f.sqliteD1(), teamId: string | null = null): Promise<Store> {
    const res = await call(db, 'POST', `/api/${item}s`, {
      body: {
        id: 'P',
        name: 'Roadmap',
        tabs: [
          { id: 't1', name: 'Pricing', elements: [box('a')] },
          { id: 't2', name: 'Roadmap', elements: [] },
        ],
      },
    });
    expect(res.status).toBe(201);
    if (teamId) db.sql.prepare(`UPDATE ${store} SET team_id = ? WHERE id = 'P'`).run(teamId);
    return db;
  }
  const read = async (res: Response) => (await res.json<Record<string, RouteItem>>())[item]!;
  return { box, call, seeded, read };
}

export function describeItemRoute(
  f: ItemRouteBindings & {
    cpu: CpuClock;
    /** What a tab's kind is in the tabs alone, for the two the tests make. */
    tabKind: string | null;
    /** Whether an owner and their team hear 410 on a trashed item from the grant's own word. livediagram and livehuddle
     *  ask the index, and test it themselves. */
    trashedGrants: boolean;
    /** Whether a grant that names no owner starts the item for the signed-in link visitor who holds it. Only
     *  livediagram and livehuddle do; the others answer such a grant 404. */
    unnamedOwnerStarts: boolean;
  },
): void {
  const { item } = f;
  const store = f.store ?? item;
  describe('the item route', () => {
    const { box, call, seeded, read } = itemRoute(f);

    describe('an item read', () => {
      it('answers its owner, with the owner id', async () => {
        const db = await seeded();
        const res = await call(db, 'GET', `/api/${item}s/P`);
        expect(res.status).toBe(200);
        const found = await read(res);
        expect(found).toMatchObject({ id: 'P', name: 'Roadmap', ownerId: 'owner' });
        expect(found.tabs.map((t) => t.name)).toEqual(['Pricing', 'Roadmap']);
      });

      it('answers anyone without a grant as missing (no existence leak)', async () => {
        const db = await seeded();
        expect((await call(db, 'GET', `/api/${item}s/P`, { owner: 'stranger' })).status).toBe(404);
        expect((await call(db, 'GET', `/api/${item}s/nope`)).status).toBe(404);
      });

      it("answers a joined team member, who is not told the owner's id", async () => {
        const db = await seeded(f.sqliteD1(), 'team1');
        const res = await call(db, 'GET', `/api/${item}s/P`, {
          owner: 'user_bob',
          teams: [{ id: 'team1', name: 'T', role: 'member' }],
        });
        expect(res.status).toBe(200);
        expect((await read(res)).ownerId).not.toBe('owner');
      });

      it('names no space to whoever’s own it is in, and its id to somebody else in it alone', async () => {
        const db = await seeded(f.sqliteD1(), 'my_owner');
        const own = { id: 'my_owner', name: 'My Space', role: 'admin', own: true };
        const told = async (method: string, opts: TestRouteOptions) =>
          (await read(await call(db, method, `/api/${item}s/P`, opts))).teamId;
        for (const teams of [[own], []]) {
          expect(await told('GET', { teams })).toBeNull();
          expect(await told('PUT', { teams, body: { name: 'Renamed' } })).toBeNull();
        }
        const { own: _own, ...theirs } = own;
        const bob = { owner: 'user_bob', teams: [theirs] };
        expect(await told('GET', bob)).toBe('my_owner');
        expect(await told('PUT', { ...bob, body: { name: 'Again' } })).toBe('my_owner');
        f.shareLink(db, 'P', 'CODE2345', 'view');
        const visitor = { owner: 'guest_v', headers: { 'X-Share-Code': 'CODE2345' } };
        expect(await told('GET', visitor)).toBeNull();
      });

      it('names its space to somebody added since their token was minted, and to no visitor by a link', async () => {
        const db = await seeded(f.sqliteD1(), 'my_owner');
        const told = async (method: string, opts: TestRouteOptions) =>
          (await read(await call(db, method, `/api/${item}s/P`, opts))).teamId;
        const grant = {
          item: 'P',
          level: 'edit' as const,
          tab: null,
          sub: 'user_bob',
          team: 'my_owner',
          owner: 'owner',
          exp: 9e9,
          shareCode: null,
          token: 't',
        };
        const bob = { owner: 'user_bob', teams: [] };
        expect(await told('GET', { ...bob, grant })).toBe('my_owner');
        expect(await told('PUT', { ...bob, grant, body: { name: 'Again' } })).toBe('my_owner');
        for (const level of ['view', 'participate', 'edit'] as const) {
          const link = { ...bob, grant: { ...grant, level, shareCode: 'CODE2345' } };
          expect(await told('GET', link)).toBeNull();
        }
      });

      it("answers a link visitor, who is not told the owner's id", async () => {
        const db = await seeded();
        f.shareLink(db, 'P', 'CODE2345', 'view');
        const res = await call(db, 'GET', `/api/${item}s/P`, {
          owner: 'guest_v',
          headers: { 'X-Share-Code': 'CODE2345' },
        });
        expect(res.status).toBe(200);
        expect((await read(res)).ownerId).not.toBe('owner');
      });

      it("starts an item the index made but nothing has written, as its grant's person's", async () => {
        const db = f.sqliteD1();
        const grant: ItemGrant = {
          item: 'N',
          level: 'edit',
          tab: null,
          sub: 'user_new',
          team: null,
          exp: Math.floor(Date.now() / 1000) + 600,
          shareCode: null,
          token: 'g',
        };
        const res = await call(db, 'GET', `/api/${item}s/N`, { owner: 'user_new', grant });
        expect(res.status).toBe(200);
        expect(await read(res)).toMatchObject({ id: 'N', name: 'Untitled', ownerId: 'user_new' });
      });

      it('never starts one for a link visitor', async () => {
        const db = f.sqliteD1();
        const grant: ItemGrant = {
          item: 'N',
          level: 'edit',
          tab: null,
          sub: 'link:CODE2345',
          team: null,
          exp: Math.floor(Date.now() / 1000) + 600,
          shareCode: 'CODE2345',
          token: 'g',
        };
        expect((await call(db, 'GET', `/api/${item}s/N`, { owner: null, grant })).status).toBe(404);
      });

      it("starts one a signed-in link visitor opens first as the index's owner, never the visitor", async () => {
        const db = f.sqliteD1();
        const grant: ItemGrant = {
          item: 'N',
          level: 'view',
          tab: null,
          sub: 'user_visitor',
          team: null,
          owner: 'user_owner',
          exp: Math.floor(Date.now() / 1000) + 600,
          shareCode: 'CODE2345',
          token: 'g',
        };
        const res = await call(db, 'GET', `/api/${item}s/N`, { owner: 'user_visitor', grant });
        expect(res.status).toBe(200);
        expect(db.sql.prepare(`SELECT owner_id FROM ${store} WHERE id = 'N'`).get()).toEqual({
          owner_id: 'user_owner',
        });
        if (f.unnamedOwnerStarts) return;
        // A grant from before the index named the owner: a link visitor's starts nothing.
        const older = f.sqliteD1();
        const { owner: _owner, ...unnamed } = grant;
        expect(
          (await call(older, 'GET', `/api/${item}s/N`, { owner: 'user_visitor', grant: unnamed }))
            .status,
        ).toBe(404);
      });
    });

    describe.runIf(f.trashedGrants)('an item in the Trash', () => {
      it('answers its owner and team 410, read or write, and stores nothing', async () => {
        const db = await seeded();
        const grant: ItemGrant = {
          item: 'P',
          level: 'edit',
          tab: null,
          sub: 'owner',
          team: null,
          owner: 'owner',
          exp: Math.floor(Date.now() / 1000) + 600,
          shareCode: null,
          token: 'g',
          trashed: true,
        };
        const got = await call(db, 'GET', `/api/${item}s/P`, { grant });
        expect(got.status).toBe(410);
        expect(await got.json()).toEqual({ error: `${item}_trashed` });
        const put = await call(db, 'PUT', `/api/${item}s/P`, { grant, body: { name: 'Renamed' } });
        expect(put.status).toBe(410);
        expect(db.sql.prepare(`SELECT name FROM ${store} WHERE id = 'P'`).get()).toEqual({
          name: 'Roadmap',
        });
      });
    });

    describe('a create', () => {
      it("refuses an id that is another person's started item", async () => {
        const db = await seeded();
        const res = await call(db, 'POST', `/api/${item}s`, {
          owner: 'stranger',
          body: { id: 'P', name: 'Mine now', tabs: [] },
        });
        expect([403, 404]).toContain(res.status);
        expect(db.sql.prepare(`SELECT owner_id, name FROM ${store} WHERE id = 'P'`).get()).toEqual({
          owner_id: 'owner',
          name: 'Roadmap',
        });
      });

      it("starts as the owner the grant names, never an editor's, and stays its owner's to re-commit", async () => {
        const db = f.sqliteD1();
        const grant = (sub: string): ItemGrant => ({
          item: 'N',
          level: 'edit',
          tab: null,
          sub,
          owner: 'user_owner',
          team: null,
          exp: Math.floor(Date.now() / 1000) + 600,
          shareCode: null,
          token: 'g',
        });
        const body = { id: 'N', name: 'Plan', tabs: [] };
        const first = await call(db, 'POST', `/api/${item}s`, {
          owner: 'user_editor',
          grant: grant('user_editor'),
          body,
        });
        expect(first.status).toBe(201);
        expect(await read(first)).toMatchObject({ id: 'N', ownerId: 'user_owner' });
        const again = await call(db, 'POST', `/api/${item}s`, {
          owner: 'user_editor',
          grant: grant('user_editor'),
          body,
        });
        expect([403, 404]).toContain(again.status);
        const owners = await call(db, 'POST', `/api/${item}s`, {
          owner: 'user_owner',
          grant: grant('user_owner'),
          body,
        });
        expect(owners.status).toBe(201);
      });

      it('is the caller own re-commit when the item is already theirs', async () => {
        const db = await seeded();
        const res = await call(db, 'POST', `/api/${item}s`, {
          body: {
            id: 'P',
            name: 'Roadmap',
            tabs: [{ id: 't1', name: 'Pricing', elements: [box('b')] }],
          },
        });
        expect(res.status).toBe(201);
      });
    });

    describe('a view grant', () => {
      it('reads, and never writes', async () => {
        const db = await seeded();
        f.shareLink(db, 'P', 'VIEW2345', 'view');
        const who = { owner: 'guest_v', headers: { 'X-Share-Code': 'VIEW2345' } };
        expect((await call(db, 'GET', `/api/${item}s/P/tabs/t1`, who)).status).toBe(200);
        const write = await call(db, 'PUT', `/api/${item}s/P/tabs/t1`, {
          ...who,
          body: { id: 't1', name: 'Pricing', elements: [] },
        });
        expect(write.status).toBe(403);
        const rename = await call(db, 'PUT', `/api/${item}s/P`, {
          ...who,
          body: { name: 'Hijack' },
        });
        expect(rename.status).toBe(403);
      });
    });

    describe('a tab-scoped visitor', () => {
      const visitor = { owner: 'visitor-1', headers: { 'X-Share-Code': 'SCOPED23' } };

      it('gets the item with every other tab locked', async () => {
        const db = await seeded();
        f.shareLink(db, 'P', 'SCOPED23', 'edit', 't2');
        const found = await read(await call(db, 'GET', `/api/${item}s/P`, visitor));
        expect(found.tabs.map((t) => t.name)).toEqual(['', 'Roadmap']);
      });

      it('reads and writes its own tab only', async () => {
        const db = await seeded();
        f.shareLink(db, 'P', 'SCOPED23', 'edit', 't2');
        expect((await call(db, 'GET', `/api/${item}s/P/tabs/t2`, visitor)).status).toBe(200);
        expect((await call(db, 'GET', `/api/${item}s/P/tabs/t1`, visitor)).status).toBe(404);
        const other = await call(db, 'PUT', `/api/${item}s/P/tabs/t1`, {
          ...visitor,
          body: { id: 't1', name: 'Pricing', elements: [] },
          headers: { ...visitor.headers, 'X-Allow-Empty': '1' },
        });
        expect([403, 404]).toContain(other.status);
      });

      it('cannot delete the tab its link is scoped to', async () => {
        const db = await seeded();
        f.shareLink(db, 'P', 'SCOPED23', 'edit', 't2');
        expect((await call(db, 'DELETE', `/api/${item}s/P/tabs/t2`, visitor)).status).toBe(403);
      });
    });

    describe('the tab autosave backstop', () => {
      const body = (elements: unknown[]) => ({ id: 't1', name: 'Pricing', elements });

      it('409s, writing nothing, when an empty body would blank a tab that has content', async () => {
        const db = await seeded();
        const res = await call(db, 'PUT', `/api/${item}s/P/tabs/t1`, { body: body([]) });
        expect(res.status).toBe(409);
        const tab = await call(db, 'GET', `/api/${item}s/P/tabs/t1`);
        expect((await tab.json<{ tab: { elements: unknown[] } }>()).tab.elements).toHaveLength(1);
      });

      it('writes the empty body the client marks intentional, and over an empty tab', async () => {
        const db = await seeded();
        const marked = await call(db, 'PUT', `/api/${item}s/P/tabs/t1`, {
          body: body([]),
          headers: { 'X-Allow-Empty': '1' },
        });
        expect(marked.status).toBe(200);
        expect(
          (await call(db, 'PUT', `/api/${item}s/P/tabs/t2`, { body: { ...body([]), id: 't2' } }))
            .status,
        ).toBe(200);
      });

      it('is a 400 for a body that is not a JSON object, never a 500', async () => {
        const db = await seeded();
        for (const path of [`/api/${item}s/P`, `/api/${item}s/P/tabs/t1`]) {
          for (const rawBody of ['[1, 2]', '{nope', 'null']) {
            const res = await call(db, 'PUT', path, { rawBody });
            expect(res.status, `${path} ${rawBody}`).toBe(400);
          }
        }
      });
    });

    describe('the tabs alone', () => {
      type Tabs = { tabs: { id: string; name: string; kind: string | null }[] };

      it('names each tab, in order, without its content', async () => {
        const db = await seeded();
        const res = await call(db, 'GET', `/api/${item}s/P/tabs`);
        expect(res.status).toBe(200);
        expect(res.headers.get('Cache-Control')).toBe('private, no-store');
        expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
        const text = await res.text();
        expect(JSON.parse(text) as Tabs).toEqual({
          tabs: [
            { id: 't1', name: 'Pricing', kind: f.tabKind },
            { id: 't2', name: 'Roadmap', kind: f.tabKind },
          ],
        });
        // The tabs' content never leaves.
        expect(text).not.toContain('elements');
      });

      it('is a 404 without a grant or an item, and a tab’s link sees its own tab alone', async () => {
        const db = await seeded();
        expect((await call(db, 'GET', `/api/${item}s/P/tabs`, { owner: 'stranger' })).status).toBe(
          404,
        );
        expect((await call(db, 'GET', `/api/${item}s/nope/tabs`)).status).toBe(404);
        f.shareLink(db, 'P', 'SCOPED23', 'view', 't2');
        const res = await call(db, 'GET', `/api/${item}s/P/tabs`, {
          owner: 'visitor-1',
          headers: { 'X-Share-Code': 'SCOPED23' },
        });
        expect(res.status).toBe(200);
        expect(await res.json<Tabs>()).toEqual({
          tabs: [{ id: 't2', name: 'Roadmap', kind: f.tabKind }],
        });
      });

      it('reads a large item’s tabs in budget, a fraction of the whole item', async () => {
        const db = f.sqliteD1();
        const many = Array.from({ length: 60 }, (_, i) => ({
          id: `t${i}`,
          name: `Tab ${i}`,
          elements: Array.from({ length: 150 }, (_, k) => box(`e${i}-${k}`)),
        }));
        expect(
          (await call(db, 'POST', `/api/${item}s`, { body: { id: 'P', name: 'Big', tabs: many } }))
            .status,
        ).toBe(201);
        const time = async (path: string) => {
          let best = Infinity;
          let bytes = 0;
          for (let k = 0; k < 5; k++) {
            const t = f.cpu.cpuNowMs();
            bytes = (await (await call(db, 'GET', path)).text()).length;
            best = Math.min(best, f.cpu.cpuNowMs() - t);
          }
          return { ms: best, bytes };
        };
        const whole = await time(`/api/${item}s/P`);
        const tabs = await time(`/api/${item}s/P/tabs`);
        // console.info is quiet in this file; the measurement is worth seeing.
        console.debug(
          `[tabs] 60 tabs of 150 elements: whole item ${whole.ms.toFixed(1)} ms ${whole.bytes} B, tabs ${tabs.ms.toFixed(1)} ms ${tabs.bytes} B`,
        );
        expect(tabs.bytes).toBeLessThan(whole.bytes);
        expect(tabs.ms).toBeLessThan(f.cpu.cpuBudgetMs(50));
      });
    });

    describe('a delete', () => {
      it('is never the item own: only the index deletes (item-index-routes.ts), and the item keeps its content', async () => {
        const db = await seeded();
        const res = await call(db, 'DELETE', `/api/${item}s/P`);
        expect(res.status).toBe(404);
        expect(db.sql.prepare(`SELECT id FROM ${store} WHERE id = 'P'`).get()).toEqual({ id: 'P' });
      });
    });
  });
}
