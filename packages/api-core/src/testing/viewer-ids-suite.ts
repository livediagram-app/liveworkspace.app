import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemGrant } from '@liveworkspace/index-app';
import type { Bound, ItemNoun, RouteBindings, SqliteD1, StoreBinding, TestEnv } from './bindings';

// Who an action is assigned to and who was mentioned, as each level reads them (docs/specs/013-workspace/share-roles.md):
// a Viewer gets names without other people's ids, and a save of a Viewer's copy puts back the ids it left out.

const ALICE = 'user_alice';
const BOB = 'guest_00000000-0000-4000-8000-00000000b0b0';
const OWNER = 'user_owner';

type El = Record<string, unknown> & { id: string };
type Action = {
  id: string;
  assignee: { userId: string | null; name: string | null };
  assignerId: string;
  assignerName: string | null;
};
type Level = ItemGrant['level'];

const action = (id: string, assignee: string, assigner: string) => ({
  id,
  name: `Ship ${id}`,
  description: '',
  assignee: { userId: assignee, name: 'Alice' },
  teamId: null,
  assignerId: assigner,
  assignerName: 'Bob',
  status: 'open',
  createdAt: 1,
  updatedAt: 1,
});
const box = (id: string, extra: Record<string, unknown> = {}): El => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 60,
  label: id,
  ...extra,
});
const people = (): El[] => [
  box('a', { action: action('x1', ALICE, BOB) }),
  box('b', { action: action('x2', BOB, ALICE) }),
  box('c', {
    commentThread: {
      resolved: false,
      comments: [
        {
          id: 'c1',
          text: 'over to @Alice',
          createdAt: 1,
          authorName: 'Bob',
          authorColor: '#000000',
          authorId: BOB,
          mentions: [{ userId: ALICE, name: 'Alice' }],
        },
      ],
    },
  }),
];

export type ViewerIdBindings = ItemNoun &
  StoreBinding &
  RouteBindings & {
    getTab: Bound<[env: TestEnv, itemId: string, tabId: string], Promise<unknown>>;
  };

const grantAt = (level: Level): ItemGrant => ({
  item: 'd1',
  level,
  tab: null,
  sub: 'link:abc',
  team: null,
  exp: 2_000_000_000,
  shareCode: 'abc',
  token: 'g',
});

/** An item whose one tab holds an action on each side and a mention, and the ways to read and save it. */
function peopleOnATab(f: ViewerIdBindings) {
  const { item } = f;
  let sql: SqliteD1;

  const write = (elements: El[]) => {
    const written = sql.sql
      .prepare('UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = ?')
      .run(JSON.stringify({ elements }), 't1');
    expect(written.changes).toBe(1);
  };

  beforeEach(() => {
    sql = f.sqliteD1();
    sql.sql.exec(`
      INSERT INTO test_${item}s (id, owner_id, name, saved_at, created_at)
        VALUES ('d1', 'user_owner', 'Payments', 1, 1);
      INSERT INTO tabs (id, name, data, updated_at, element_count) VALUES ('t1', 'Main', '{"elements":[]}', 1, 0);
      INSERT INTO ${item}_tabs (${item}_id, tab_id, order_index, added_at) VALUES ('d1', 't1', 0, 1);
    `);
    write(people());
    vi.spyOn(console, 'info').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  const call = (method: string, path: string, who: Level | 'owner', as = ALICE, body?: unknown) =>
    f.handleItems(
      f.makeTestRouteContext(method, `/api/${item}s/d1${path}`, {
        env: sql.env,
        owner: who === 'owner' ? OWNER : as,
        ...(who === 'owner' ? {} : { grant: grantAt(who) }),
        ...(body === undefined ? {} : { body }),
      }),
    );
  const read = async (who: Level | 'owner', as = ALICE) => {
    const res = await call('GET', '/tabs/t1', who, as);
    expect(res.status).toBe(200);
    return (await res.json<{ tab: { id: string; name: string; elements: El[] } }>()).tab;
  };
  const stored = async () => ((await f.getTab(sql.env, 'd1', 't1')) as { elements: El[] }).elements;
  return { sql: () => sql, write, call, read, stored };
}

const actionOf = (els: El[], id: string) => els.find((e) => e.id === id)!.action as Action;

export function describeViewerIds(f: ViewerIdBindings): void {
  describe('ids by share level', () => {
    const { call, read, stored } = peopleOnATab(f);

    describe('the tab read, by level', () => {
      it('hands a Viewer names, not ids, and keeps its own id so For You finds its actions', async () => {
        const tab = await read('view', ALICE);
        expect(JSON.stringify(tab)).not.toContain(BOB);
        expect(actionOf(tab.elements, 'a').assignee).toEqual({ userId: ALICE, name: 'Alice' });
        expect(actionOf(tab.elements, 'a').assignerId).toBe('hidden');
        expect(actionOf(tab.elements, 'a').assignerName).toBe('Bob');
        expect(actionOf(tab.elements, 'b').assignee.userId).toBe('hidden');
        expect(actionOf(tab.elements, 'b').assignee.name).toBe('Alice');
      });

      it('hides every id from a Viewer who is somebody else', async () => {
        const text = JSON.stringify(await read('view', 'user_carol'));
        expect(text).not.toContain(ALICE);
        expect(text).not.toContain(BOB);
      });

      it.each(['participate', 'edit'] as const)('hands a %s every id', async (level) => {
        const tab = await read(level, 'user_carol');
        expect(actionOf(tab.elements, 'a').assignerId).toBe(BOB);
        expect(actionOf(tab.elements, 'b').assignee.userId).toBe(BOB);
      });

      it('hands the owner every id', async () => {
        const tab = await read('owner');
        expect(actionOf(tab.elements, 'a').assignee.userId).toBe(ALICE);
        expect(actionOf(tab.elements, 'b').assignerId).toBe(ALICE);
      });
    });

    describe('the comment list, by level', () => {
      const list = async (level: Level) => {
        const res = await call('GET', '/comments', level, 'user_carol');
        expect(res.status).toBe(200);
        return JSON.stringify(await res.json());
      };

      it('names who was mentioned to a Viewer without their id, and with it to a Participant', async () => {
        const seen = await list('view');
        expect(seen).toContain('Alice');
        expect(seen).not.toContain(ALICE);
        expect(await list('participate')).toContain(ALICE);
      });
    });

    describe('a save made from a Viewer copy', () => {
      // The data-loss guard: the copy a Viewer read, saved whole by an Editor (a link raised while the editor was open),
      // stores every id as it was.
      it('never wipes an id', async () => {
        const copy = await read('view', 'user_carol');
        expect(JSON.stringify(copy)).toContain('hidden');
        const renamed = copy.elements.map((e) => (e.id === 'b' ? { ...e, label: 'Renamed' } : e));
        const res = await call('PUT', '/tabs/t1', 'edit', 'user_carol', {
          ...copy,
          elements: renamed,
        });
        expect(res.status).toBe(200);
        const after = await stored();
        expect(actionOf(after, 'a')).toEqual(action('x1', ALICE, BOB));
        expect(actionOf(after, 'b')).toEqual(action('x2', BOB, ALICE));
        expect(after.find((e) => e.id === 'b')!.label).toBe('Renamed');
        const thread = after.find((e) => e.id === 'c')!.commentThread as {
          comments: { mentions: { userId: string }[] }[];
        };
        expect(thread.comments[0]!.mentions[0]!.userId).toBe(ALICE);
        expect(JSON.stringify(after)).not.toContain('hidden');
      });

      it('stores what the owner saves as it was', async () => {
        const res = await call('PUT', '/tabs/t1', 'owner', OWNER, {
          id: 't1',
          name: 'Main',
          elements: people(),
        });
        expect(res.status).toBe(200);
        expect(actionOf(await stored(), 'a').assignee.userId).toBe(ALICE);
      });
    });
  });
}

/** The ids a product's component library adds (livedesign and livesites): who has a component open for editing, and what
 *  its mains hold. */
export function describeComponentViewerIds(
  f: ViewerIdBindings & {
    putComponent: Bound<[env: TestEnv, component: unknown], Promise<unknown>>;
    exportItemCopy: Bound<
      [env: TestEnv, itemId: string, tabs: null, reader: string],
      Promise<{ components?: { elements: El[] }[] } | null>
    >;
  },
): void {
  describe('ids in components, by share level', () => {
    const { sql, write, call, read, stored } = peopleOnATab(f);

    describe('a component edit session', () => {
      beforeEach(() => write([box('i', { componentEditBy: BOB })]));

      it('reads hidden to a Viewer and named to an Editor', async () => {
        expect((await read('view', 'user_carol')).elements[0]!.componentEditBy).toBe('hidden');
        expect((await read('edit', 'user_carol')).elements[0]!.componentEditBy).toBe(BOB);
      });

      it('survives a save of the Viewer copy', async () => {
        const copy = await read('view', 'user_carol');
        const res = await call('PUT', '/tabs/t1', 'edit', 'user_carol', copy);
        expect(res.status).toBe(200);
        expect((await stored())[0]!.componentEditBy).toBe(BOB);
      });
    });

    describe("a copy's component mains", () => {
      it("clears other people's ids and stores no placeholder", async () => {
        await f.putComponent(sql().env, {
          id: 'c9',
          name: 'Card',
          elements: people(),
          width: 100,
          height: 60,
          updatedAt: 1,
        });
        const copy = await f.exportItemCopy(sql().env, 'd1', null, ALICE);
        const mine = copy!.components![0]!.elements;
        expect(JSON.stringify(mine)).not.toMatch(/hidden|guest_/);
        expect(actionOf(mine, 'a').assignee.userId).toBe(ALICE);
        expect(actionOf(mine, 'b').assignee).toEqual({ userId: null, name: 'Alice' });
        expect(actionOf(mine, 'a').assignerId).toBe('');
      });
    });
  });
}
