import type { ItemGrant } from '@liveworkspace/index-app';
import { describe, expect, it, vi, type Mock } from 'vitest';
import type {
  Bound,
  ItemNoun,
  SqliteD1,
  TestElement,
  TestEnv,
  TestRouteOptions,
  TestTab,
} from './bindings';

// An item's snapshots (docs/specs/013-workspace/snapshots.md): snapshot, edit, revert gives the snapshot back with its
// tabs' ids and folders and what the product keeps beside them; a sixth drops the oldest; only an Editor of the whole
// item sees them, a token is refused; a write from before the revert is fenced.

export const SNAPSHOT_OWNER = 'user_ada';

type StoredTab = TestTab & { connection?: unknown };

export type SnapshotBindings<Store extends SqliteD1 = SqliteD1> = ItemNoun & {
  sqliteD1: Bound<[base?: object], Store>;
  makeTestRouteContext: Bound<[method: string, path: string, opts?: TestRouteOptions], object>;
  serveSnapshots: Bound<[ctx: unknown, handled: () => Promise<Response>], Promise<Response>>;
  /** Puts the item `A` in the store, named and owned as its create writes it. */
  startItem: Bound<[db: SqliteD1, env: TestEnv], unknown>;
  upsertTab: Bound<[env: TestEnv, itemId: string, tab: TestTab, order: number], Promise<unknown>>;
  /** A shape the product draws. */
  shape: string;
};

export const snapshotGrant = (over: Partial<ItemGrant> = {}): ItemGrant => ({
  item: 'A',
  level: 'edit',
  tab: null,
  sub: SNAPSHOT_OWNER,
  team: null,
  exp: 9_999_999_999,
  shareCode: null,
  token: 'signed',
  ...over,
});

export type SnapshotRequest = {
  body?: unknown;
  grant?: ItemGrant | null;
  token?: boolean;
  headers?: Record<string, string>;
};

/** The item `A` with two tabs, the second in a folder, and its snapshot door as its owner reaches it. */
export function snapshotKit<Store extends SqliteD1>(f: SnapshotBindings<Store>) {
  const store = f.store ?? f.item;
  const box = (id: string): TestElement => ({
    id,
    type: 'shape',
    shape: f.shape,
    x: 0,
    y: 0,
    width: 100,
    height: 100,
  });
  async function arrange() {
    const db = f.sqliteD1({});
    const reverted: Mock = vi.fn();
    const env: Store['env'] & { SNAPSHOT_REVERTED: Mock } = {
      ...db.env,
      SNAPSHOT_REVERTED: reverted,
    };
    await f.startItem(db, env);
    await f.upsertTab(env, 'A', { id: 't1', name: 'One', elements: [box('b1')] }, 0);
    await f.upsertTab(env, 'A', { id: 't2', name: 'Two', elements: [box('b2')] }, 1);
    db.sql.prepare(`UPDATE ${store}_tabs SET folder = 'Later' WHERE tab_id = 't2'`).run();
    const send = (method: string, path: string, opts: SnapshotRequest = {}) => {
      const ctx = f.makeTestRouteContext(method, `/api/${f.item}s/A${path}`, {
        owner: SNAPSHOT_OWNER,
        accountUserId: SNAPSHOT_OWNER,
        env,
        body: opts.body,
        headers: opts.headers,
        grant: opts.grant === undefined ? snapshotGrant() : opts.grant,
        token: opts.token ? { id: 'tok_1' } : null,
      });
      return f.serveSnapshots(ctx, async () => new Response('handled'));
    };
    return { db, env, send, reverted };
  }
  return { arrange, box };
}

export function describeSnapshots(
  f: SnapshotBindings & {
    getTab: Bound<[env: TestEnv, itemId: string, tabId: string], Promise<StoredTab | null>>;
    deleteTabRow: Bound<[env: TestEnv, itemId: string, tabId: string], Promise<unknown>>;
    /** What the item keeps beside its tabs (a deck, or a component library): put there, changed, and checked to be as
     *  it was put. Null for liveplanner, whose cards, card types and Sheets are its own test. */
    beside: Record<'put' | 'change' | 'check', Bound<[db: SqliteD1, env: TestEnv], unknown>> | null;
    /** Whether a chart can read from a liveplanner sheet here. */
    charts: boolean;
    /** Whether a tab can be connected to another product's item. */
    connectedTabs: boolean;
    /** A tab's named versions, for a product that keeps them (Work Tracker 1097). */
    namedVersions: {
      keep: Bound<
        [
          env: TestEnv,
          version: {
            tabId: string;
            name: string;
            author: { id: string; name: string; color: string };
            now: number;
          },
        ],
        Promise<{ id: string } | null | undefined>
      >;
      read: Bound<
        [env: TestEnv, tabId: string, id: string],
        Promise<{ summary: { name?: string | null } } | null>
      >;
    } | null;
    /** The header a write carries to say which revert it knows of (`@liveworkspace/snapshots`). */
    generationHeader: string;
    /** A write to the item that a revert fences: its method and its path. */
    write: [method: string, path: string];
  },
): void {
  const store = f.store ?? f.item;
  const kit = snapshotKit(f);
  const { box } = kit;
  const grantOf = snapshotGrant;
  const OWNER = SNAPSHOT_OWNER;
  async function arrange() {
    const world = await kit.arrange();
    await f.beside?.put(world.db, world.env);
    return world;
  }

  describe('snapshots', () => {
    it.runIf(f.beside)(
      'snapshot, edit, revert gives the snapshot back: tabs, ids, order, folders and what else it keeps',
      async () => {
        const { db, env, send, reverted } = await arrange();
        const taken = await send('POST', '/snapshots', { body: { name: 'Before' } });
        expect(taken.status).toBe(201);
        const { snapshot } = await taken.json<{ snapshot: { id: string } }>();

        // Edit: change a tab, delete one, add one, change what else it keeps.
        await f.upsertTab(env, 'A', { id: 't1', name: 'Renamed', elements: [] }, 0);
        db.sql.prepare(`DELETE FROM ${store}_tabs WHERE tab_id = 't2'`).run();
        await f.upsertTab(env, 'A', { id: 't3', name: 'New', elements: [box('b3')] }, 2);
        await f.beside!.change(db, env);
        const revBefore = (
          db.sql.prepare("SELECT rev FROM tabs WHERE id = 't1'").get() as { rev: number }
        ).rev;

        const res = await send('POST', `/snapshots/${snapshot.id}/revert`);
        expect(res.status).toBe(200);
        expect(reverted).toHaveBeenCalledWith(1);
        const t1 = await f.getTab(env, 'A', 't1');
        expect(t1).toMatchObject({ name: 'One' });
        expect(t1?.elements.map((e) => e.id)).toEqual(['b1']);
        expect((await f.getTab(env, 'A', 't2'))?.name).toBe('Two');
        const links = db.sql
          .prepare(
            `SELECT tab_id, folder FROM ${store}_tabs WHERE ${store}_id = ? ORDER BY order_index`,
          )
          .all('A') as { tab_id: string; folder: string | null }[];
        expect(links).toEqual([
          { tab_id: 't1', folder: null },
          { tab_id: 't2', folder: 'Later' },
        ]);
        await f.beside!.check(db, env);
        // The revision moved on, so a draft kept over the old one is never replayed.
        const revAfter = (
          db.sql.prepare("SELECT rev FROM tabs WHERE id = 't1'").get() as { rev: number }
        ).rev;
        expect(revAfter).toBeGreaterThan(revBefore);

        // The automatic snapshot holds the edit, so the revert can be undone.
        const list = await (
          await send('GET', '/snapshots')
        ).json<{
          snapshots: { id: string; kind: string }[];
        }>();
        expect(list.snapshots.map((s) => s.kind)).toEqual(['before-revert', 'manual']);
        await send('POST', `/snapshots/${list.snapshots[0]!.id}/revert`);
        expect((await f.getTab(env, 'A', 't3'))?.name).toBe('New');
        expect(await f.getTab(env, 'A', 't2')).toBeNull();
      },
    );

    it.runIf(f.connectedTabs)(
      'brings a connected tab removed since back connected, never as an empty tab',
      async () => {
        const { db, env, send } = await arrange();
        const connection = { id: 'cn_abcdefghijklmnop', app: 'liveplanner', itemId: 'P' };
        await f.upsertTab(env, 'A', { id: 't3', name: 'Plan', elements: [] }, 2);
        db.sql
          .prepare("UPDATE tabs SET connection = ? WHERE id = 't3'")
          .run(JSON.stringify(connection));
        const taken = await send('POST', '/snapshots', { body: { name: 'Connected' } });
        const { snapshot } = await taken.json<{ snapshot: { id: string } }>();
        await f.deleteTabRow(env, 'A', 't3');

        expect((await send('POST', `/snapshots/${snapshot.id}/revert`)).status).toBe(200);
        // Its connection ended with its removal, so it offers Connect Again (connected-tabs.md "Removing").
        expect((await f.getTab(env, 'A', 't3'))?.connection).toEqual(connection);
      },
    );

    // Work Tracker 1097: a tab's named versions share the snapshot tables, scoped to the tab.
    it.runIf(f.namedVersions)(
      "never lists, counts or reverts a tab's named versions, and a revert keeps them",
      async () => {
        const { db, env, send } = await arrange();
        const author = { id: OWNER, name: 'Ada', color: '#000' };
        const named = await f.namedVersions!.keep(env, {
          tabId: 't1',
          name: 'Mine',
          author,
          now: 5,
        });
        for (let i = 0; i < 6; i += 1)
          await send('POST', '/snapshots', { body: { name: `n${i}` } });
        const list = await (
          await send('GET', '/snapshots')
        ).json<{ snapshots: { id: string }[] }>();
        expect(list.snapshots).toHaveLength(5);
        expect(list.snapshots.map((s) => s.id)).not.toContain(named!.id);
        expect((await send('DELETE', `/snapshots/${named!.id}`)).status).toBe(404);
        expect((await send('POST', `/snapshots/${named!.id}/revert`)).status).toBe(404);
        await send('POST', `/snapshots/${list.snapshots[4]!.id}/revert`);
        expect((await f.namedVersions!.read(env, 't1', named!.id))?.summary.name).toBe('Mine');
        expect(db.sql.prepare('SELECT COUNT(*) AS n FROM tab_named_versions').get()).toEqual({
          n: 1,
        });
      },
    );

    it.runIf(f.charts)(
      'puts back the link of a chart that reads from a plan, and undoing the revert does too',
      async () => {
        const { env, send } = await arrange();
        const chartSheetSource = {
          app: 'liveplanner' as const,
          itemId: 'plan_1',
          itemName: 'Budget',
          readAt: 1,
          sheetId: 'sheet_1',
          range: { r1: 'rowaa', c1: 'colaa', r2: 'rowbb', c2: 'colbb' },
          sheetName: 'Costs',
          a1: 'A1:B2',
        };
        const chart = { ...box('c'), shape: 'bar-chart', chartSheetSource };
        await f.upsertTab(env, 'A', { id: 't1', name: 'One', elements: [chart] }, 0);
        const linkNow = async () => (await f.getTab(env, 'A', 't1'))?.elements[0]?.chartSheetSource;
        const taken = await send('POST', '/snapshots', { body: { name: 'Linked' } });
        const { snapshot } = await taken.json<{ snapshot: { id: string } }>();

        const res = await send('POST', `/snapshots/${snapshot.id}/revert`);
        expect(await linkNow()).toEqual(chartSheetSource);
        const { reverted } = await res.json<{ reverted: { safetySnapshotId: string } }>();
        await send('POST', `/snapshots/${reverted.safetySnapshotId}/revert`);
        expect(await linkNow()).toEqual(chartSheetSource);
      },
    );

    it('keeps the latest five: a sixth drops the oldest', async () => {
      const { send } = await arrange();
      for (let i = 0; i < 6; i += 1) await send('POST', '/snapshots', { body: { name: `n${i}` } });
      const list = await (
        await send('GET', '/snapshots')
      ).json<{
        snapshots: { name: string }[];
      }>();
      expect(list.snapshots.map((s) => s.name)).toEqual(['n5', 'n4', 'n3', 'n2', 'n1']);
    });

    it('only an Editor of the whole item sees them; a token is refused', async () => {
      const { send } = await arrange();
      expect((await send('GET', '/snapshots')).status).toBe(200);
      for (const grant of [
        grantOf({ level: 'participate' }),
        grantOf({ level: 'view' }),
        grantOf({ tab: 't1' }),
        null,
      ]) {
        expect((await send('GET', '/snapshots', { grant })).status).toBe(404);
        expect((await send('POST', '/snapshots', { grant })).status).toBe(404);
      }
      expect((await send('POST', '/snapshots', { token: true })).status).toBe(403);
    });

    it('fences a write from before the revert and passes everything else on', async () => {
      const { send } = await arrange();
      const taken = await send('POST', '/snapshots', { body: {} });
      const { snapshot } = await taken.json<{ snapshot: { id: string } }>();
      await send('POST', `/snapshots/${snapshot.id}/revert`);
      const stale = await send(...f.write, { headers: { [f.generationHeader]: '0' } });
      expect(stale.status).toBe(409);
      const fresh = await send(...f.write, { headers: { [f.generationHeader]: '1' } });
      expect(await fresh.text()).toBe('handled');
    });
  });
}
