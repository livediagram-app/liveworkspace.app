import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Bound, ItemNoun, SqliteD1, TestElement } from './bindings';

type Selection = { elementIds: string[]; name: string; color: string; mine: boolean };
type Who = { owner?: string; token?: boolean; headers?: Record<string, string> };
type Room = { calls: { url: string; body: unknown }[] };

type Kit = ItemNoun & {
  /** The store's D1 of a test database. */
  storeOf: Bound<[db: SqliteD1], D1Database>;
  /** The table that links an item to its tabs. */
  linkTable: string;
  /** What the store throws for a tab over the cap. */
  tabTooLarge: () => Error;
  box: Bound<[id: string, label?: string, x?: number], TestElement>;
  call: Bound<
    [db: SqliteD1, method: string, path: string, body?: unknown, who?: Who],
    Promise<Response>
  >;
  /** Item `D` with a tab `t1` holding `a` and `b`, or the elements given. */
  setUp: Bound<
    [selections?: Selection[], elements?: never[]],
    Promise<{ db: SqliteD1; room: Room }>
  >;
  stored: Bound<[db: SqliteD1, tab?: string], TestElement[]>;
  records: Bound<[db: SqliteD1], Record<string, unknown>[]>;
};

const OWNER = 'user_owner';
const HELD: Selection = { elementIds: ['a', 'b'], name: 'Bea', color: '#f00', mine: false };

function quiet() {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
}

/** Meets each of the next `times` tab writes with `first`: a person's save, or the store's refusal. */
function meetWrites(store: D1Database, times: number, first: () => void) {
  const batch = store.batch.bind(store);
  let left = times;
  store.batch = async <R>(statements: D1PreparedStatement[]) => {
    const writesTab = statements.some((s) =>
      /INSERT INTO tabs\b/.test((s as unknown as { query: string }).query),
    );
    if (writesTab && left > 0) {
      left -= 1;
      first();
    }
    return batch<R>(statements);
  };
}
const personSaves = (db: SqliteD1) => () =>
  void db.sql.prepare("UPDATE tabs SET rev = rev + 1 WHERE id = 't1'").run();
const askedSelections = (room: Room) => room.calls.some((c) => c.url.includes('/selections'));

/** What a changeset meets between its request and its write (each product's docs/specs/024-agents/blueprints/
 *  agent-changesets.md "The pipeline"), each check on its own. */
export function describeChangesetChecks(
  f: Kit & {
    submit: Bound<[db: SqliteD1, body: unknown, who?: Who, query?: string], Promise<Response>>;
    /** Whether a new comment on an element is kept. */
    elementComments: boolean;
    /** A template that brings an empty tab its pages and no element; null where no template has pages. */
    pagesTemplate: string | null;
    /** The most operations one changeset holds. */
    maxOperations: number;
  },
): void {
  const { item, storeOf, tabTooLarge, box, call, setUp, stored, records, submit } = f;
  const { linkTable, elementComments, pagesTemplate, maxOperations } = f;
  const relabel = { operations: [{ op: 'set', target: 'a', fields: { label: 'new' } }] };

  describe("a changeset's checks", () => {
    afterEach(() => vi.restoreAllMocks());

    it('finds no tab to edit where there is none: only a replace makes one', async () => {
      quiet();
      const { db } = await setUp();
      const path = `/api/${item}s/D/tabs/t9/changesets`;
      const res = await call(db, 'POST', path, relabel, { token: true });
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'not_found' });
      expect(db.sql.prepare("SELECT id FROM tabs WHERE id = 't9'").get()).toBeUndefined();
    });

    it('refuses a tab id over 128 characters', async () => {
      quiet();
      const { db } = await setUp();
      const make = (id: string) =>
        call(
          db,
          'POST',
          `/api/${item}s/D/tabs/${id}/changesets`,
          { replace: { elements: [box('x')] } },
          { token: true },
        );
      const res = await make('t'.repeat(129));
      expect(res.status).toBe(422);
      expect(await res.json()).toEqual({
        error: 'invalid_value',
        message: 'a tab id holds at most 128 characters',
      });
      expect(records(db)).toEqual([]);
      expect((await make('t'.repeat(128))).status).toBe(200);
    });

    it('takes the most operations one changeset holds, and says the cap to one more', async () => {
      quiet();
      const { db } = await setUp();
      const many = (count: number) => ({
        operations: Array.from({ length: count }, () => relabel.operations[0]),
      });
      expect((await submit(db, many(maxOperations))).status).toBe(200);
      const res = await submit(db, many(maxOperations + 1));
      expect(res.status).toBe(413);
      expect(await res.json()).toEqual({
        error: 'too_large',
        cap: maxOperations,
        message: `${maxOperations + 1} operations; the cap is ${maxOperations}`,
      });
    });

    it("asks the room who holds what for a token, never for a person's own changeset", async () => {
      quiet();
      const { db, room } = await setUp([HELD]);
      expect((await submit(db, relabel, {})).status).toBe(200);
      expect(askedSelections(room)).toBe(false);
      expect((await submit(db, relabel)).status).toBe(409);
      expect(askedSelections(room)).toBe(true);
    });

    it("reads `selected` as what the agent's own person selected, never what somebody else did", async () => {
      quiet();
      const theirs = { ...HELD, elementIds: ['b'] };
      const label = { operations: [{ op: 'set', target: 'selected', fields: { label: 'new' } }] };
      const { db } = await setUp([theirs, { ...HELD, elementIds: ['a'], mine: true }]);
      expect((await submit(db, label)).status).toBe(200);
      expect(stored(db).map((e) => e.label)).toEqual(['new', 'b']);
      const { db: other } = await setUp([theirs]);
      expect((await submit(other, label)).status).toBe(422);
      expect(records(other)).toEqual([]);
    });

    it('answers a refused operation with the conflict when the caller read an older tab', async () => {
      quiet();
      const { db } = await setUp();
      const missing = [{ op: 'set', target: 'gone', fields: { label: 'x' } }];
      const refused = await submit(db, { operations: missing, base: { rev: 1 } });
      expect(refused.status).toBe(422);
      expect((await submit(db, relabel, {})).status).toBe(200);
      const res = await submit(db, { operations: missing, base: { rev: 1 }, strict: true });
      expect(res.status).toBe(412);
      expect(await res.json()).toEqual({ error: 'stale_tab', rev: 2 });
    });

    it('repeats a create that lost to another create of the tab', async () => {
      quiet();
      const { db } = await setUp();
      for (const [id, taken] of [
        ['t8', 'tabs.id'],
        ['t9', `${linkTable}.tab_id`],
      ]) {
        meetWrites(storeOf(db), 1, () => {
          throw new Error(`D1_ERROR: UNIQUE constraint failed: ${taken}: SQLITE_CONSTRAINT`);
        });
        const path = `/api/${item}s/D/tabs/${id}/changesets`;
        const body = { replace: { elements: [box('x')] } };
        expect((await call(db, 'POST', path, body, { token: true })).status).toBe(200);
      }
    });

    it('answers a tab the store finds too large, writing nothing', async () => {
      quiet();
      const { db } = await setUp();
      meetWrites(storeOf(db), 1, () => {
        throw tabTooLarge();
      });
      const res = await submit(db, relabel);
      expect(res.status).toBe(413);
      expect(await res.json()).toEqual({
        error: 'too_large',
        message: 'the changeset or the tab it leaves is over the cap',
      });
      expect(records(db)).toEqual([]);
    });

    it(
      elementComments
        ? 'credits a new comment to its author, marked for a token and not for a person'
        : 'keeps no new comment on an element',
      async () => {
        quiet();
        const { db } = await setUp();
        const said = async (id: string, who: Who) => {
          const comment = {
            id,
            text: 'Check this',
            createdAt: 1,
            authorName: 'X',
            authorColor: '#000000',
            authorId: 'user_other',
          };
          const a = { ...box('a'), commentThread: { comments: [comment] } };
          const res = await submit(db, { replace: { elements: [a, box('b', 'b', 200)] } }, who);
          expect(res.status).toBe(200);
          const thread = stored(db).find((e) => e.id === 'a')!.commentThread as
            { comments: object[] } | undefined;
          return thread?.comments ?? [];
        };
        const agents = await said('c1', { token: true });
        const persons = await said('c2', {});
        if (!elementComments) {
          expect([agents, persons]).toEqual([[], []]);
          return;
        }
        expect(agents).toMatchObject([
          { authorId: OWNER, authorName: 'Webber', ai: true, tokenId: 'tok_1' },
        ]);
        expect(persons).toMatchObject([{ authorId: OWNER, authorName: 'Webber' }]);
        expect(persons[0]).not.toHaveProperty('ai');
        expect(persons[0]).not.toHaveProperty('tokenId');
      },
    );

    if (pagesTemplate !== null) {
      it('repeats a lost race of a template that brings pages and no element', async () => {
        quiet();
        const { db } = await setUp([], []);
        meetWrites(storeOf(db), 1, personSaves(db));
        const body = { replace: { template: pagesTemplate } };
        const res = await submit(db, body);
        expect(res.status).toBe(200);
        const { changeset, text } = await res.json<{ changeset: unknown; text: string }>();
        expect(changeset).toBeNull();
        const tab = db.sql.prepare("SELECT data, rev FROM tabs WHERE id = 't1'").get()!;
        expect(JSON.parse(tab.data as string)).toHaveProperty('pages');
        expect(text).toContain(`(rev ${String(tab.rev)})`);
        meetWrites(storeOf(db), 1, () => {
          throw tabTooLarge();
        });
        db.sql
          .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'")
          .run('{"name":"T","elements":[]}');
        expect((await submit(db, body)).status).toBe(413);
      });
    }
  });
}

/** What a revert meets before it writes (each product's docs/specs/024-agents/agent-changesets.md "Revert"). */
export function describeRevertChecks(
  f: Kit & {
    /** A changeset labelling `a`, whoever holds it, or putting `b` before `a`: its id. */
    change: Bound<[db: SqliteD1, edit?: 'label' | 'swap'], Promise<string>>;
    /** The most bytes one part of a changeset holds. */
    partMaxBytes: number;
  },
): void {
  const { item, storeOf, tabTooLarge, call, setUp, stored, records, change } = f;
  const { linkTable, partMaxBytes } = f;
  const revert = (db: SqliteD1, id: string, who: Who = {}) =>
    call(db, 'POST', `/api/${item}s/D/changesets/${id}/revert`, undefined, who);

  describe("a revert's checks", () => {
    afterEach(() => vi.restoreAllMocks());

    it("holds a token's off what a person holds, and asks nothing for a person's", async () => {
      quiet();
      const { db, room } = await setUp([HELD]);
      const id = await change(db);
      const res = await revert(db, id, { token: true });
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({
        error: 'elements_held',
        held: [{ id: 'a', by: { name: 'Bea', color: '#f00' } }],
      });
      expect(records(db)).toHaveLength(1);
      room.calls.splice(0);
      expect((await revert(db, id)).status).toBe(200);
      expect(askedSelections(room)).toBe(false);
    });

    it('finds nothing to revert once its parts are swept or its tab left the item', async () => {
      quiet();
      const { db } = await setUp();
      const id = await change(db);
      const gone = async () => {
        const res = await revert(db, id);
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({ error: 'not_found' });
      };
      const parts = db.sql.prepare('SELECT * FROM agent_changeset_parts').all();
      expect(parts).toHaveLength(3);
      db.sql.exec("DELETE FROM agent_changeset_parts WHERE part = 'inverse'");
      await gone();
      const inverse = parts.find((p) => p.part === 'inverse')!;
      const keys = Object.keys(inverse);
      db.sql
        .prepare(
          `INSERT INTO agent_changeset_parts (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
        )
        .run(...keys.map((k) => inverse[k]!));
      db.sql.exec(`DELETE FROM ${linkTable} WHERE tab_id = 't1'`);
      await gone();
    });

    it('repeats a lost race once, then says the tab is busy', async () => {
      quiet();
      const { db } = await setUp();
      const id = await change(db);
      meetWrites(storeOf(db), 2, personSaves(db));
      const busy = await revert(db, id);
      expect(busy.status).toBe(409);
      expect(await busy.json()).toEqual({
        error: 'tab_busy',
        message: 'the tab kept changing; try again',
      });
      expect(records(db)).toHaveLength(1);
      meetWrites(storeOf(db), 1, personSaves(db));
      expect((await revert(db, id)).status).toBe(200);
      expect(records(db)[1]).toMatchObject({ revert_of: id });
    });

    it('puts the elements back in the order the changeset found them in', async () => {
      quiet();
      const { db } = await setUp();
      const id = await change(db, 'swap');
      expect(stored(db).map((e) => e.id)).toEqual(['b', 'a']);
      expect(records(db)[0]).toMatchObject({ added: 0, removed: 0 });
      expect((await revert(db, id)).status).toBe(200);
      expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
    });

    it('counts what it changed, by kind, and names the changeset before it to the room', async () => {
      quiet();
      const { db, room } = await setUp();
      const id = await change(db);
      room.calls.splice(0);
      await revert(db, id);
      const counts = { added: 0, changed: 1, removed: 0 };
      expect(records(db)[1]).toMatchObject(counts);
      const relayed = room.calls.find((c) => c.url.endsWith('/mutation'))!.body;
      expect(relayed).toMatchObject({
        op: { counts, prevRev: records(db)[0]!.rev, rev: records(db)[1]!.rev, revertOf: id },
      });
    });

    it("tells the room a token's revert by a key that is not its id", async () => {
      quiet();
      const { db, room } = await setUp();
      const id = await change(db);
      room.calls.splice(0);
      expect((await revert(db, id, { token: true })).status).toBe(200);
      const relayed = room.calls.find((c) => c.url.endsWith('/mutation'))!.body;
      expect(relayed).toMatchObject({
        op: { agentKey: expect.stringMatching(/^[0-9a-f]{12}$/) as string },
      });
      expect(JSON.stringify(relayed)).not.toContain(records(db)[1]!.token_id);
    });

    it('answers a tab the store finds too large, or a change over the cap of one part', async () => {
      quiet();
      const { db } = await setUp();
      const id = await change(db);
      meetWrites(storeOf(db), 1, () => {
        throw tabTooLarge();
      });
      const res = await revert(db, id);
      expect(res.status).toBe(413);
      expect(await res.json()).toEqual({ error: 'too_large' });
      // Many small elements: a tab under its cap, and a part over it by what each op says beside its element.
      const [first] = stored(db);
      const element = (n: number) => ({ ...first!, id: `e${String(n).padStart(6, '0')}` });
      const count = Math.floor((partMaxBytes * 0.95) / JSON.stringify([element(0)]).length);
      const elements = Array.from({ length: count }, (_, n) => element(n));
      const part = db.sql.prepare('UPDATE agent_changeset_parts SET data = ? WHERE part = ?');
      part.run(
        JSON.stringify(elements.map(({ id: gone }) => ({ kind: 'remove', id: gone }))),
        'ops',
      );
      part.run(
        JSON.stringify(elements.map((e, at) => ({ kind: 'add', element: e, at }))),
        'inverse',
      );
      let writes = 0;
      meetWrites(storeOf(db), 1, () => void (writes += 1));
      expect((await revert(db, id)).status).toBe(413);
      expect(writes).toBe(0);
      // Thousands of elements, so longer than most on a busy machine.
    }, 30_000);

    it('takes a new id when its own is taken', async () => {
      quiet();
      const { db } = await setUp();
      const id = await change(db);
      meetWrites(storeOf(db), 1, () => {
        throw new Error('D1_ERROR: UNIQUE constraint failed: agent_changesets.id');
      });
      expect((await revert(db, id)).status).toBe(200);
      expect(records(db)).toHaveLength(2);
    });
  });
}
