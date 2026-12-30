import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import type {
  ItemFieldsResponse,
  SiteSheetColumnsResponse,
  SiteSheetRowsResponse,
} from '@liveplanner/api-schema';
import { emptyLayout, type SheetCellJson, type SheetLayout } from '@liveplanner/sheets';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// What a public website's section reads from a plan (docs/specs/015-api/api.md "Sheet rows for a site"): only what was
// asked for, only to someone who can read the plan, and never an email, a hidden row or a hidden column.

let sql: SqliteD1;

async function call<T = Record<string, unknown>>(
  path: string,
  opts: {
    method?: string;
    body?: unknown;
    owner?: string | null;
    code?: string;
    community?: boolean;
  } = {},
) {
  const { method = 'GET', body, owner = 'owner', code, community } = opts;
  const pending: Promise<unknown>[] = [];
  const ctx = makeTestRouteContext(method, `/api/projects/d1${path}`, {
    env: sql.env,
    owner,
    ...(code ? { headers: { 'X-Share-Code': code } } : {}),
    ...(body === undefined ? {} : { body }),
    waitUntil: (p) => void pending.push(p),
  });
  const res = await handleProjects(
    community && code ? { ...ctx, community: { code, open: true } } : ctx,
  );
  await Promise.all(pending);
  const text = await res.text();
  return { status: res.status, text, body: (text ? JSON.parse(text) : null) as T };
}

let n = 0;
const rand = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;

const money = (v: number) => ({ i: { n: v }, f: { nf: 'currency', cur: '£' } }) as const;
const text = (s: string) => ({ i: { s } });

// Dish, Course, Price, Cost (hidden), Supplier (emails), Photo, On, Booking.
const MENU: (Omit<SheetCellJson, 'r' | 'c'> | null)[][] = [
  ['Dish', 'Course', 'Price', 'Cost', 'Supplier', 'Photo', 'On', 'Book'].map(text),
  [
    text('Crab'),
    text('Starters'),
    money(9.5),
    money(3),
    text('sam@crab.example'),
    text('https://pics.example/crab.jpg'),
    { i: { n: 46_100 }, f: { nf: 'date' as const } },
    text('https://book.example/crab'),
  ],
  [
    text('Lamb'),
    text('Mains'),
    money(19.5),
    money(8),
    text('jo@farm.example'),
    text('/api/images/secret'),
    { i: { n: 46_090 }, f: { nf: 'date' as const } },
    text('javascript:alert(1)'),
  ],
  [
    text('Soup'),
    text('Starters'),
    money(7),
    money(1),
    text('jo@farm.example'),
    text('https://pics.example/soup.png'),
    null,
    text('https://book.example/soup'),
  ],
  [
    text('Secret Stew'),
    text('Mains'),
    money(1),
    money(1),
    text('jo@farm.example'),
    null,
    null,
    null,
  ],
  [text('ann@private.example'), text('mains '), money(4), null, null, null, null, null],
];

let layout: SheetLayout;
const col = (i: number) => layout.cols[i]!;

beforeEach(async () => {
  n = 7;
  sql = sqliteD1();
  (sql.env as unknown as { PLAN_ROOM: unknown }).PLAN_ROOM = {
    idFromName: (x: string) => x,
    get: () => ({ fetch: async () => new Response(null, { status: 204 }) }),
  };
  clearTestProfiles();
  setTestProfile('owner', 'Webber', '#3b82f6');
  const drawn = JSON.stringify({
    elements: [
      {
        id: 'e1',
        type: 'shape',
        shape: 'plan-sheet',
        x: 0,
        y: 0,
        width: 9,
        height: 9,
        planSheet: { sheetId: 'sheetA00' },
      },
    ],
  });
  sql.sql.exec(`
    INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at) VALUES ('d1', 'owner', 'Plan', 1, 1, 1);
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'One', '${drawn}', 1);
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('t2', 'Two', '{"elements":[]}', 1);
    INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('d1', 't1', 0, 1);
    INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('d1', 't2', 1, 1);
    INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('VIEW', 'd1', 'view', NULL, 1);
    INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('TAB1', 'd1', 'view', 't1', 1);
    INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('TAB2', 'd1', 'view', 't2', 1);
  `);
  layout = emptyLayout(rand, 12, 10);
  layout.hiddenCols = [col(3)];
  layout.hiddenRows = [layout.rows[4]!];
  const cells = MENU.flatMap((row, r) =>
    row.flatMap((x, c) => (x ? [{ r: layout.rows[r]!, c: col(c), ...x }] : [])),
  );
  for (const [id, title] of [
    ['sheetA00', 'Menu'],
    ['sheetB00', 'Deleted'],
  ])
    expect(
      (await call('/sheets', { method: 'POST', body: { id, tabId: 't1', title, layout, cells } }))
        .status,
    ).toBe(201);
});

const rows = (query: string, opts = {}) =>
  call<SiteSheetRowsResponse & { error?: string }>(`/sheet-rows?sheet=sheetA00&${query}`, opts);

describe('GET /sheet-columns', () => {
  it('names the columns a site may show with what each holds, and never a value', async () => {
    const read = await call<SiteSheetColumnsResponse>('/sheet-columns');
    expect(read.status).toBe(200);
    // A sheet nothing draws any more is not offered.
    expect(read.body.sheets.map((s) => s.name)).toEqual(['Menu']);
    expect(read.body.sheets[0]!.columns.map((c) => [c.label, c.kind])).toEqual([
      ['Dish', 'text'],
      ['Course', 'text'],
      ['Price', 'currency'],
      ['Photo', 'image'],
      ['On', 'date'],
      ['Book', 'link'],
    ]);
    for (const secret of ['Crab', '9.5', 'Cost', 'Supplier', '@', 'Webber', 'owner'])
      expect(read.text).not.toContain(secret);
  });

  it('answers a Viewer, their one tab to a tab link, and nobody without access', async () => {
    const as = (path: string, code?: string) =>
      call<SiteSheetColumnsResponse>(path, { owner: 'other', ...(code ? { code } : {}) });
    expect((await as('/sheet-columns', 'VIEW')).body.sheets).toHaveLength(1);
    expect((await as('/sheet-columns?tabId=t1', 'TAB1')).body.sheets).toHaveLength(1);
    expect((await as('/sheet-columns?tabId=t2', 'TAB2')).body.sheets).toHaveLength(0);
    expect((await as('/sheet-columns?tabId=t2&sheet=sheetA00', 'TAB2')).status).toBe(404);
    expect((await as('/sheet-columns')).status).toBe(403);
    expect((await call('/sheet-columns', { owner: null })).status).toBe(400);
    expect((await call('/sheet-columns', { method: 'POST' })).status).toBe(405);
    expect(
      (await call('/sheet-columns', { owner: null, code: 'VIEW', community: true })).status,
    ).not.toBe(200);
  });
});

describe('GET /sheet-rows', () => {
  it('sends only the columns asked for, as the sheet shows them', async () => {
    const read = await rows(`cols=${col(0)},${col(2)}`);
    expect(read.body.columns.map((c) => c.label)).toEqual(['Dish', 'Price']);
    expect(read.body.rows.map((r) => Object.values(r.values))).toEqual([
      ['Crab', '£9.50'],
      ['Lamb', '£19.50'],
      ['Soup', '£7.00'],
      // An email in a column that isn't one of emails is left out.
      ['£4.00'],
    ]);
    expect(read.body.total).toBe(4);
    for (const secret of ['Starters', 'Secret Stew', '@', 'pics.example', 'Course', 'Webber'])
      expect(read.text).not.toContain(secret);
  });

  it('never sends a hidden or email column, even asked for by id', async () => {
    const read = await rows(`cols=${col(0)},${col(3)},${col(4)}`);
    expect(read.body.columns.map((c) => c.label)).toEqual(['Dish']);
    expect(read.text).not.toContain('£3.00');
    expect(read.text).not.toContain('crab.example');
  });

  it('keeps web pictures, web links and days, and nothing else in those columns', async () => {
    const read = await rows(`cols=${col(5)},${col(6)},${col(7)}`);
    expect(read.body.rows.map((r) => r.values)).toEqual([
      {
        [col(5)]: 'https://pics.example/crab.jpg',
        [col(6)]: '2026-03-19',
        [col(7)]: 'https://book.example/crab',
      },
      { [col(6)]: '2026-03-09' },
      { [col(5)]: 'https://pics.example/soup.png', [col(7)]: 'https://book.example/soup' },
    ]);
  });

  it('filters, sorts by value, groups in the sheet order and pages', async () => {
    const names = (r: SiteSheetRowsResponse) => r.rows.map((x) => x.values[col(0)]);
    const starters = await rows(`cols=${col(0)}&where=${col(1)}&is=STARTERS`);
    expect(names(starters.body)).toEqual(['Crab', 'Soup']);
    expect(starters.text).not.toContain('Starters');
    const dear = await rows(`cols=${col(0)}&sort=${col(2)}&reverse=1`);
    expect(names(dear.body)).toEqual(['Lamb', 'Crab', 'Soup']);
    // No date: last, either way round.
    for (const way of ['', '&reverse=1'])
      expect(names((await rows(`cols=${col(0)}&sort=${col(6)}${way}`)).body).at(-1)).toBe('Soup');
    const grouped = await rows(`cols=${col(0)}&group=${col(1)}&sort=${col(2)}`);
    expect(grouped.body.groups).toEqual(['Starters', 'Mains']);
    expect(grouped.body.rows[0]).toMatchObject({ group: 'Starters' });
    const page = await rows(`cols=${col(0)}&limit=1&offset=1`);
    expect(names(page.body)).toEqual(['Lamb']);
    expect(page.body.total).toBe(3);
  });

  it('says when the filter column is gone, and refuses what is out of bounds', async () => {
    expect((await rows(`cols=${col(0)}&where=${col(3)}&is=x`)).status).toBe(409);
    expect((await rows(`cols=${col(0)}&limit=101`)).status).toBe(400);
    expect((await rows('cols=')).status).toBe(400);
    expect((await rows(`cols=${col(0)}&is=${'x'.repeat(101)}`)).status).toBe(400);
    expect((await call(`/sheet-rows?sheet=sheetB00&cols=${col(0)}`)).status).toBe(404);
    expect((await rows(`cols=${col(0)}`, { owner: 'other' })).status).toBe(403);
    expect((await rows(`cols=${col(0)}`, { owner: 'other', code: 'VIEW' })).status).toBe(200);
  });
});

describe('GET /items?fields=', () => {
  beforeEach(async () => {
    for (const title of ['One', 'Two', 'Three'])
      await call('/items', {
        method: 'POST',
        body: { type: 'task', fields: { title, description: 'Private words', labels: ['Hush'] } },
      });
  });

  it('pages through the cards holding only the fields asked for, and no one', async () => {
    const seen: string[] = [];
    let after = '';
    for (let i = 0; i < 5; i++) {
      const read = await call<ItemFieldsResponse>(`/items?fields=title&limit=2&after=${after}`);
      expect(read.status).toBe(200);
      for (const secret of ['Private words', 'Hush', 'createdBy', 'Webber', 'thread'])
        expect(read.text).not.toContain(secret);
      for (const item of read.body.items) {
        expect(Object.keys(item).sort()).toEqual([
          'createdAt',
          'fields',
          'id',
          'rank',
          'type',
          'updatedAt',
        ]);
        seen.push(item.fields.title as string);
      }
      if (!read.body.next) break;
      after = read.body.next;
    }
    expect(seen.sort()).toEqual(['One', 'Three', 'Two']);
  });

  it('refuses a page out of bounds and a caller without access', async () => {
    expect((await call('/items?fields=')).status).toBe(400);
    expect((await call('/items?fields=title&limit=501')).status).toBe(400);
    expect((await call('/items?fields=title', { owner: 'other' })).status).toBe(403);
    expect(
      (
        await call<ItemFieldsResponse>('/items?fields=title&tabId=t2', {
          owner: 'other',
          code: 'TAB2',
        })
      ).body.items,
    ).toEqual([]);
  });
});
