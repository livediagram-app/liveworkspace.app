import { afterEach, describe, expect, it, vi } from 'vitest';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import type { Bound, ItemNoun, SqliteD1, TestElement, TestEnv, TestRouteOptions } from './bindings';

type ParsedView = { request: { view: string }; json: boolean };
type Who = { owner?: string; headers?: Record<string, string> };

// Item views over REST on real SQLite (each product's docs/specs/024-agents, its views' "REST", R23 and R26): the gates,
// the refusals, the query, what a view logs and the Viewed event. The product seeds item `D` (`setUp`), and tests its own
// outline, its lint's words and what a tab-scoped visitor sees itself.
export function describeViewsRoute(
  f: ItemNoun & {
    getItem: Bound<[env: TestEnv, id: string], Promise<{ tabs: unknown[] } | null>>;
    answerOverview: Bound<
      [ctx: unknown, parsed: ParsedView, viewed: unknown, tabScope: string | null],
      Promise<Response>
    >;
    parseViewQuery: Bound<[url: URL, scope: 'tab' | 'item'], unknown>;
    makeTestRouteContext: Bound<[method: string, path: string, opts?: TestRouteOptions], object>;
    box: Bound<
      [id: string, label: string, x?: number, extra?: Record<string, unknown>],
      TestElement
    >;
    /** What tab `t1` holds. */
    ELEMENTS: TestElement[];
    settled: () => Promise<unknown>;
    call: Bound<
      [db: SqliteD1, method: string, path: string, body?: unknown, who?: Who],
      Promise<Response>
    >;
    setUp: Bound<[extraTabs?: number, room?: unknown], Promise<SqliteD1>>;
    viewed: () => unknown[];
    /** The kind of box the product's `box` draws. */
    shape: string;
    /** Whether the product has a lint view. */
    lints: boolean;
    /** Whether a tab has the graph and layout views. */
    drawn: boolean;
    /** Whether the product still draws arrows and frames. In livehuddle they are retired elements, read as any other. */
    arrows: boolean;
  },
): void {
  const {
    item,
    getItem,
    answerOverview,
    parseViewQuery,
    makeTestRouteContext,
    box,
    ELEMENTS,
    settled,
    call,
    setUp,
    viewed,
    shape,
    lints,
    drawn,
    arrows,
  } = f;
  describe('views route', () => {
    const OWNER = 'user_owner';

    const tabView = (db: SqliteD1, query: string, who: Who = {}) =>
      call(db, 'GET', `/api/${item}s/D/tabs/t1?${query}`, undefined, who);
    const docView = (db: SqliteD1, query: string, who: Who = {}) =>
      call(db, 'GET', `/api/${item}s/D?${query}`, undefined, who);

    let infos: unknown[][] = [];
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });
    const quiet = () => {
      infos = [];
      vi.spyOn(console, 'info').mockImplementation((...args: unknown[]) => void infos.push(args));
      vi.spyOn(console, 'warn').mockImplementation(() => {});
    };
    const logged = (fingerprint: string) => infos.find((args) => args[0] === fingerprint)?.[1];

    describe('tab views over REST (R23)', () => {
      it('answers JSON with json=1, never carrying a person id', async () => {
        quiet();
        const db = await setUp();
        const res = await tabView(db, 'view=show&ref=orders&json=1');
        expect(res.headers.get('Content-Type')).toBe('application/json');
        const body = await res.json<Record<string, unknown>>();
        expect(body).toMatchObject({
          ref: 'orders',
          kind: shape,
          omitted: ['commentThread.comments[].authorId'],
        });
        expect(JSON.stringify(body)).not.toContain('user_sam_secret');
      });

      if (drawn) {
        it('serves every tab view and counts each by name', async () => {
          quiet();
          const db = await setUp();
          for (const query of [
            'view=graph',
            'view=layout&coarse=1',
            'view=comments&all=1',
            'view=find&q=pay',
            'view=outline&style=1&budget=50&door=mcp',
          ]) {
            expect((await tabView(db, query)).status).toBe(200);
          }
          expect(logged('[views] budget outline')).toMatchObject({ budget: 50 });
          await settled();
          expect(viewed()).toEqual(['Comments', 'Find', 'Graph', 'Layout', 'Outline']);
        });
      }

      it('leaves the plain tab read as it was', async () => {
        const db = await setUp();
        const res = await call(db, 'GET', `/api/${item}s/D/tabs/t1`);
        expect((await res.json<{ tab: { id: string } }>()).tab.id).toBe('t1');
      });

      if (arrows) {
        it('logs unknown kinds without dropping them', async () => {
          quiet();
          const db = await setUp();
          const data = JSON.stringify({
            elements: [
              ...ELEMENTS,
              { id: 'holo', type: 'hologram', label: 'x' },
              { ...box('blob', 'b'), shape: 'blob' },
            ],
          });
          db.sql.prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'").run(data);
          const text = await (await tabView(db, 'view=outline')).text();
          expect(text).toContain('? hologram holo "x"');
          expect(logged('[views] unknown kinds')).toEqual({
            tab: 't1',
            hologram: 1,
            'shape:blob': 1,
          });
        });
      }
    });

    type Selection = { elementIds: string[]; name: string; color: string; mine: boolean };

    // A room answering /selections, recording what it was asked.
    function room(selections: Selection[] | 'down') {
      const asked: string[] = [];
      const binding = {
        idFromName: (name: string) => name,
        get: () => ({
          fetch: async (input: string) => {
            asked.push(input);
            if (selections === 'down') return new Response('no', { status: 500 });
            return Response.json({ selections });
          },
        }),
      };
      return { asked, binding };
    }

    describe('show selected over REST (R27)', () => {
      const mine = (elementIds: string[]): Selection => ({
        elementIds,
        name: 'Webber',
        color: '#000',
        mine: true,
      });

      it("shows what the owner has selected, never anyone else's selection, and logs the read", async () => {
        quiet();
        const r = room([mine(['payments']), { ...mine(['orders']), mine: false }]);
        const db = await setUp(0, r.binding);
        const res = await tabView(db, 'view=show&ref=selected');
        expect(res.status).toBe(200);
        const text = await res.text();
        expect(text).toContain(`${shape} payments "Payments"`);
        expect(text).not.toContain(`${shape} orders`);
        expect(r.asked).toHaveLength(1);
        expect(r.asked[0]).toContain('/selections?tab=t1&person=');
        expect(r.asked[0]).toContain(await personTagFor('D', OWNER));
        expect(logged('[views] selection')).toEqual({ doc: 'D', tab: 't1', read: true, count: 1 });
        await settled();
        expect(viewed()).toEqual(['Show']);
      });

      it('answers 404 when nothing is selected, or the room cannot be read', async () => {
        quiet();
        const empty = await tabView(await setUp(0, room([]).binding), 'view=show&ref=selected');
        expect(empty.status).toBe(404);
        expect(await empty.json()).toMatchObject({
          error: 'target_not_found',
          message: 'nothing is selected',
        });
        quiet();
        const down = await tabView(await setUp(0, room('down').binding), 'view=show&ref=selected');
        expect(down.status).toBe(404);
        expect(await down.json()).toMatchObject({ message: 'the selection could not be read' });
        expect(logged('[views] selection')).toEqual({ doc: 'D', tab: 't1', read: false, count: 0 });
      });

      it('asks the room for no other view, and for no other ref', async () => {
        quiet();
        const r = room([mine(['payments'])]);
        const db = await setUp(0, r.binding);
        expect((await tabView(db, 'view=outline')).status).toBe(200);
        expect((await tabView(db, 'view=show&ref=orders')).status).toBe(200);
        expect(r.asked).toEqual([]);
      });
    });

    if (lints) {
      describe('the lint over REST', () => {
        it('answers the report as JSON with json=1', async () => {
          quiet();
          const db = await setUp();
          const res = await tabView(db, 'view=lint&json=1');
          expect(res.status).toBe(200);
          const report = await res.json<{ measures: { boxes: number }; findings: unknown[] }>();
          expect(report.measures.boxes).toBe(4);
          expect(Array.isArray(report.findings)).toBe(true);
        });

        it('stays behind the read gate', async () => {
          quiet();
          const db = await setUp();
          const stranger = { owner: 'user_stranger' };
          const plain = await call(db, 'GET', `/api/${item}s/D/tabs/t1`, undefined, stranger);
          expect(plain.status).toBe(403);
          expect((await tabView(db, 'view=lint', stranger)).status).toBe(plain.status);
        });
      });
    }

    describe('ref refusals over REST (R4, R5, E17, E18)', () => {
      it('answers 404 with the nearest refs for a ref that names nothing', async () => {
        quiet();
        const db = await setUp();
        const res = await tabView(db, 'view=show&ref=paymnts');
        expect(res.status).toBe(404);
        expect(await res.json()).toMatchObject({
          error: 'target_not_found',
          input: 'paymnts',
          candidates: [{ ref: 'payments' }],
        });
        expect(logged('[views] ref refused')).toEqual({
          error: 'target_not_found',
          stale: false,
          candidates: 1,
        });
      });

      it('answers 400 with every candidate for an ambiguous prefix, marking a stale one', async () => {
        quiet();
        const db = await setUp();
        const res = await tabView(db, 'view=outline&only=0bcd');
        expect(res.status).toBe(400);
        expect(await res.json()).toMatchObject({
          error: 'target_ambiguous',
          stale: true,
          candidates: [{ ref: '0bcd0001' }, { ref: '0bcd0002' }],
        });
      });

      if (drawn && arrows) {
        it('refuses an arrow as a subtree (VW41)', async () => {
          quiet();
          const db = await setUp();
          const res = await tabView(db, 'view=layout&only=arrow-1');
          expect(res.status).toBe(400);
          expect(await res.json()).toEqual({
            error: 'invalid_value',
            message: 'only takes an element, not an arrow',
          });
        });
      }
    });

    describe('parseViewQuery (VW43)', () => {
      const parse = (query: string, scope: 'tab' | 'item' = 'tab') => {
        const url = new URL(`https://x/api?${query}`);
        return scope === 'tab' ? parseViewQuery(url, 'tab') : parseViewQuery(url, 'item');
      };
      const refusal = async (query: string, scope: 'tab' | 'item' = 'tab') => {
        const res = parse(query, scope);
        if (!(res instanceof Response)) throw new Error(query);
        expect(res.status).toBe(400);
        return res.json();
      };

      it('is null without a view, and reads every parameter', () => {
        expect(parse('json=1')).toBeNull();
        expect(parse('view=outline&budget=300&door=mcp&only=c991&style=1&json=1')).toEqual({
          request: {
            view: 'outline',
            budget: 300,
            door: 'mcp',
            only: 'c991',
            ref: undefined,
            q: undefined,
            coarse: undefined,
            style: true,
            all: undefined,
          },
          json: true,
        });
      });

      it('refuses every malformed parameter', async () => {
        quiet();
        const cases: [string, string][] = [
          ['view=outline&q=x', 'q does not apply to view outline'],
          ['view=outline&colour=1', 'colour does not apply to view outline'],
          ['view=outline&json=true', 'json takes 1'],
          ['view=outline&budget=0', 'budget takes a whole number from 1 to 1000000'],
          ['view=outline&budget=1.5', 'budget takes a whole number from 1 to 1000000'],
          ['view=outline&budget=1000001', 'budget takes a whole number from 1 to 1000000'],
          ['view=outline&door=web', 'door takes cli or mcp'],
          ['view=outline&only=', 'only takes a ref of 1 to 256 characters'],
          [`view=show&ref=${'a'.repeat(257)}`, 'ref takes a ref of 1 to 256 characters'],
          ['view=find&q=', 'q takes 1 to 200 characters'],
          [`view=find&q=${'a'.repeat(201)}`, 'q takes 1 to 200 characters'],
          ['view=show', 'view show needs ref'],
          ['view=find', 'view find needs q'],
        ];
        for (const [query, message] of cases)
          expect(await refusal(query)).toEqual({ error: 'invalid_value', message });
      });

      it('counts q in code points', () => {
        expect(parse(`view=find&q=${encodeURIComponent('😀'.repeat(200))}`)).not.toBeInstanceOf(
          Response,
        );
      });
    });

    describe('the overview over REST', () => {
      it('answers JSON with json=1 and a budget', async () => {
        quiet();
        const db = await setUp();
        const body = await (
          await docView(db, 'view=overview&json=1&budget=40&door=mcp')
        ).json<Record<string, Record<string, unknown>> & { elision: { command: string } | null }>();
        expect(Object.keys(body[item]!).sort()).toEqual(['id', 'name', 'savedAt', 'tabs']);
        expect(body.elision?.command).toMatch(new RegExp(`^read_${item} \\{"budget":\\d+\\}$`));
      });

      it('leaves the plain item read as it was', async () => {
        const db = await setUp();
        const res = await call(db, 'GET', `/api/${item}s/D`);
        expect((await res.json<Record<string, { id: string }>>())[item]!.id).toBe('D');
      });
    });

    if (drawn) {
      describe('views at the edges of time', () => {
        it('warns of a slow render', async () => {
          quiet();
          const warns: unknown[][] = [];
          vi.mocked(console.warn).mockImplementation((...args: unknown[]) => void warns.push(args));
          const db = await setUp();
          let now = Date.now();
          vi.spyOn(Date, 'now').mockImplementation(() => (now += 150));
          expect((await tabView(db, 'view=graph')).status).toBe(200);
          expect(warns.find((w) => w[0] === '[views] slow graph')?.[1]).toMatchObject({
            elements: 6,
          });
        });

        it('leaves out a tab whose body is gone by the time the overview reads it', async () => {
          quiet();
          const db = await setUp();
          const theItem = (await getItem(db.env, 'D'))!;
          const ghost = { ...theItem.tabs[0]!, id: 'ghost', name: 'Gone' };
          const parsed: ParsedView = { request: { view: 'outline' }, json: false };
          const ctx = makeTestRouteContext('GET', `/api/${item}s/D`, { env: db.env, owner: OWNER });
          const all = await answerOverview(
            ctx,
            parsed,
            { ...theItem, tabs: [...theItem.tabs, ghost] },
            null,
          );
          expect((await all.text()).split('\n')).toHaveLength(3);
          const scoped = await answerOverview(ctx, parsed, { ...theItem, tabs: [ghost] }, 'ghost');
          expect(await scoped.text()).toBe('doc D "Checkout" · 0 tabs · edited just now');
        });

        it("reads the one tab a tab's own link opens", async () => {
          quiet();
          const db = await setUp();
          const theItem = (await getItem(db.env, 'D'))!;
          const parsed: ParsedView = { request: { view: 'outline' }, json: false };
          const ctx = makeTestRouteContext('GET', `/api/${item}s/D`, { env: db.env, owner: OWNER });
          const lines = async (scope: string | null) =>
            (await (await answerOverview(ctx, parsed, theItem, scope)).text()).split('\n');
          expect(await lines(null)).toHaveLength(3);
          expect(await lines((theItem.tabs[0] as { id: string }).id)).toHaveLength(2);
        });
      });
    }

    describe('views behind the read gate (E22, E23, E25)', () => {
      it('gives a stranger exactly what the plain read gives', async () => {
        quiet();
        const db = await setUp();
        const stranger = { owner: 'stranger' };
        const plainTab = await call(db, 'GET', `/api/${item}s/D/tabs/t1`, undefined, stranger);
        expect(plainTab.status).toBeGreaterThanOrEqual(403);
        expect((await tabView(db, 'view=outline', stranger)).status).toBe(plainTab.status);
        expect((await docView(db, 'view=overview', stranger)).status).toBe(404);
        await settled();
        expect(viewed()).toEqual([]);
      });
    });
  });
}
