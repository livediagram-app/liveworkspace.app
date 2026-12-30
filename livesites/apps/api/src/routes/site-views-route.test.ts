import { afterEach, describe, expect, it, vi } from 'vitest';
import { ELEMENT_VIEW_WORDS } from '@livesites/api-schema';
import { OVERVIEW_TAB_BATCH } from '@livesites/site-views';
import type { Element } from '@livesites/design';
import { testShareLink } from '../test-sqlite-d1';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { captureTelemetry, TELEMETRY_ON } from '@liveworkspace/telemetry/testing';
import { getSite } from '../db/sites';
import { answerOverview, parseViewQuery, type ParsedView } from './site-views-route';
import { handleSites } from './sites';
import { makeTestRouteContext } from './test-route-context';

// Design views over REST on real SQLite (docs/specs/024-agents/site-views.md; blueprint "REST",
// R23 and R26): the gates, scope, refusals, headers and the Viewed event.

const OWNER = 'user_owner';
const box = (id: string, label: string, x = 0, extra: Record<string, unknown> = {}): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: 120,
  height: 60,
  label,
  ...extra,
});
const comment = {
  id: 'c1',
  text: 'Is this right?',
  createdAt: Date.UTC(2026, 8, 27),
  authorName: 'Sam',
  authorColor: '#000',
  authorId: 'user_sam_secret',
};
const ELEMENTS: Element[] = [
  {
    id: 'frame-1',
    type: 'shape',
    shape: 'frame',
    x: -20,
    y: -20,
    width: 600,
    height: 200,
    label: 'Services',
  },
  box('orders', 'Orders service', 0, { commentThread: { comments: [comment], resolved: false } }),
  box('payments', 'Payments', 300),
  {
    id: 'arrow-1',
    type: 'arrow',
    from: { kind: 'pinned', elementId: 'orders', anchor: 'e' },
    to: { kind: 'pinned', elementId: 'payments', anchor: 'w' },
    label: 'charge',
  },
  box('0bcd0001-x', 'Ambiguous one', 0, { y: 400 }),
  box('0bcd0002-x', 'Ambiguous two', 300, { y: 400 }),
];

type Who = { owner?: string; headers?: Record<string, string> };
const pending: Promise<unknown>[] = [];
const settled = () => Promise.all(pending.splice(0));

function call(db: SqliteD1, method: string, path: string, body?: unknown, who: Who = {}) {
  const owner = who.owner ?? OWNER;
  return handleSites(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner,
      accountUserId: owner,
      verifiedUserId: owner,
      body,
      headers: who.headers,
      waitUntil: (p) => void pending.push(p),
    }),
  );
}

async function setUp(extraTabs = 0) {
  const db = sqliteD1({ ...TELEMETRY_ON });
  sent = captureTelemetry();
  const tabs = [
    { id: 't1', name: 'Architecture', elements: ELEMENTS },
    ...Array.from({ length: extraTabs + 1 }, (_, i) => ({
      id: `t${i + 2}`,
      name: `Tab ${i + 2}`,
      elements: [box(`n${i}`, 'Note')],
    })),
  ];
  const created = await call(db, 'POST', '/api/sites', { id: 'D', name: 'Checkout', tabs });
  expect(created.status).toBe(201);
  return db;
}

const tabView = (db: SqliteD1, query: string, who: Who = {}) =>
  call(db, 'GET', `/api/sites/D/tabs/t1?${query}`, undefined, who);
const docView = (db: SqliteD1, query: string, who: Who = {}) =>
  call(db, 'GET', `/api/sites/D?${query}`, undefined, who);
// The Agent·Viewed types posted to the telemetry service since setUp, sorted.
let sent: ReturnType<typeof captureTelemetry> = [];
const viewed = () =>
  sent
    .filter((e) => e.category === 'Agent' && e.action === 'Viewed')
    .map((e) => e.type)
    .sort();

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
  it('answers the comments as text with the tab revision, logs it and counts it (R26)', async () => {
    quiet();
    const db = await setUp();
    const res = await tabView(db, 'view=comments');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/plain');
    expect(res.headers.get('ETag')).toBe('W/"1"');
    const text = await res.text();
    expect(text).toContain('Is this right?');
    expect(text.split('\n')[0]).toContain('tab t1 "Architecture"');
    expect(logged('[views] rendered comments')).toMatchObject({ doc: 'D', tab: 't1', elements: 6 });
    await settled();
    expect(viewed()).toEqual(['Comments']);
  });

  it('answers JSON with json=1, never carrying a person id', async () => {
    quiet();
    const db = await setUp();
    const res = await tabView(db, 'view=comments&json=1');
    expect(res.headers.get('ETag')).toBe('W/"1"');
    const text = await res.text();
    expect(JSON.parse(text)).toMatchObject({
      header: { view: 'comments', rev: 1 },
      threads: [{ ref: 'orders', comments: [{ authorName: 'Sam' }] }],
    });
    expect(text).not.toContain('user_sam_secret');
  });

  it('leaves the plain tab read as it was, every stored element in it', async () => {
    const db = await setUp();
    const res = await call(db, 'GET', '/api/sites/D/tabs/t1');
    expect((await res.json<{ tab: { elements: Element[] } }>()).tab.elements).toHaveLength(6);
  });
});

describe('parseViewQuery (VW43)', () => {
  const parse = (query: string, scope: 'tab' | 'site' = 'tab') =>
    parseViewQuery(new URL(`https://x/api?${query}`), scope);
  const refusal = async (query: string, scope: 'tab' | 'site' = 'tab') => {
    const res = parse(query, scope);
    if (!(res instanceof Response)) throw new Error(query);
    expect(res.status).toBe(400);
    return res.json();
  };

  it('is null without a view, and reads every parameter', () => {
    expect(parse('json=1')).toBeNull();
    expect(parse('view=comments&budget=300&door=mcp&all=1&json=1')).toEqual({
      options: { budget: 300, door: 'mcp', all: true },
      json: true,
    });
    expect(parse('view=overview', 'site')).toEqual({
      options: { budget: undefined, door: 'cli', all: false },
      json: false,
    });
  });

  it('refuses a view of drawn elements at both doors in words that point to the site view', async () => {
    quiet();
    const names = 'outline graph layout show find diff lint pages components'.split(' ');
    for (const name of names)
      for (const scope of ['tab', 'site'] as const)
        expect(await refusal(`view=${name}`, scope), name).toEqual({
          error: 'elements_retired',
          message: ELEMENT_VIEW_WORDS,
        });
    expect(logged('[views] elements-retired')).toEqual({ view: 'outline' });
  });

  it('refuses a view the door does not serve, naming those it does', async () => {
    quiet();
    expect(await refusal('view=overview')).toEqual({
      error: 'unknown_view',
      message: 'view takes comments here',
    });
    expect(await refusal('view=comments', 'site')).toEqual({
      error: 'unknown_view',
      message: 'view takes overview here',
    });
    expect(logged('[views] invalid request')).toEqual({ parameter: 'view', error: 'unknown_view' });
  });

  it('refuses every malformed parameter', async () => {
    quiet();
    const cases: [string, string][] = [
      ['view=comments&q=x', 'q does not apply to view comments'],
      ['view=comments&json=true', 'json takes 1'],
      ['view=comments&all=0', 'all takes 1'],
      ['view=comments&budget=0', 'budget takes a whole number from 1 to 1000000'],
      ['view=comments&budget=1.5', 'budget takes a whole number from 1 to 1000000'],
      ['view=comments&budget=1000001', 'budget takes a whole number from 1 to 1000000'],
      ['view=comments&door=web', 'door takes cli or mcp'],
    ];
    for (const [query, message] of cases)
      expect(await refusal(query)).toEqual({ error: 'invalid_value', message });
  });
});

describe('the overview over REST', () => {
  it('reads every tab a batch at a time and answers one line each', async () => {
    quiet();
    const db = await setUp(OVERVIEW_TAB_BATCH);
    const res = await docView(db, 'view=overview');
    expect(res.status).toBe(200);
    const lines = (await res.text()).split('\n');
    expect(lines[0]).toMatch(/^doc D "Checkout" · 10 tabs · edited just now$/);
    expect(lines[1]).toBe(
      '  tab t1 "Architecture" · no site yet · 6 older drawn elements · threads 1 open/1 · rev 1',
    );
    expect(lines).toHaveLength(11);
    expect(logged('[views] overview')).toMatchObject({ doc: 'D', tabs: 10, batches: 2 });
    await settled();
    expect(viewed()).toEqual(['Overview']);
  });

  it('answers JSON with json=1 and a budget', async () => {
    quiet();
    const db = await setUp();
    const body = await (
      await docView(db, 'view=overview&json=1&budget=40&door=mcp')
    ).json<{
      site: Record<string, unknown>;
      elision: { command: string } | null;
    }>();
    expect(Object.keys(body.site).sort()).toEqual(['id', 'name', 'savedAt', 'tabs']);
    expect(body.elision?.command).toMatch(/^read_site \{"budget":\d+\}$/);
  });

  it('leaves the plain design read as it was', async () => {
    const db = await setUp();
    const res = await call(db, 'GET', '/api/sites/D');
    expect((await res.json<{ site: { id: string } }>()).site.id).toBe('D');
  });
});

describe('views at the edges of time', () => {
  it('warns of a slow render', async () => {
    quiet();
    const warns: unknown[][] = [];
    vi.mocked(console.warn).mockImplementation((...args: unknown[]) => void warns.push(args));
    const db = await setUp();
    let now = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => (now += 150));
    expect((await tabView(db, 'view=comments')).status).toBe(200);
    expect(warns.find((w) => w[0] === '[views] slow comments')?.[1]).toMatchObject({ elements: 6 });
  });

  it('leaves out a tab whose body is gone by the time the overview reads it', async () => {
    quiet();
    const db = await setUp();
    const siteItem = (await getSite(db.env, 'D'))!;
    const ghost = { ...siteItem.tabs[0]!, id: 'ghost', name: 'Gone' };
    const parsed: ParsedView = { options: { door: 'cli', all: false }, json: false };
    const ctx = makeTestRouteContext('GET', '/api/sites/D', { env: db.env, owner: OWNER });
    const all = await answerOverview(
      ctx,
      parsed,
      { ...siteItem, tabs: [...siteItem.tabs, ghost] },
      null,
    );
    expect((await all.text()).split('\n')).toHaveLength(3);
    const scoped = await answerOverview(ctx, parsed, { ...siteItem, tabs: [ghost] }, 'ghost');
    expect(await scoped.text()).toBe('doc D "Checkout" · 0 tabs · edited just now');
  });
});

describe('views behind the read gate (E22, E23, E25)', () => {
  it('gives a stranger exactly what the plain read gives', async () => {
    quiet();
    const db = await setUp();
    const stranger = { owner: 'stranger' };
    const plainTab = await call(db, 'GET', '/api/sites/D/tabs/t1', undefined, stranger);
    expect(plainTab.status).toBeGreaterThanOrEqual(403);
    expect((await tabView(db, 'view=comments', stranger)).status).toBe(plainTab.status);
    expect((await docView(db, 'view=overview', stranger)).status).toBe(404);
    await settled();
    expect(viewed()).toEqual([]);
  });

  it('scopes a tab-scoped visitor to its tab, never reading the others', async () => {
    quiet();
    const db = await setUp();
    testShareLink(db, 'D', 'SCOPED', 'view', 'never', 't2');
    const who = { owner: 'guest', headers: { 'X-Share-Code': 'SCOPED' } };
    expect((await tabView(db, 'view=comments', who)).status).toBe(404);
    const lines = (await (await docView(db, 'view=overview', who)).text()).split('\n');
    expect(lines.slice(1)).toEqual([
      '  tab t1 (out of scope)',
      '  tab t2 "Tab 2" · no site yet · 1 older drawn element · rev 1',
    ]);
    expect(logged('[views] overview')).toMatchObject({ batches: 1 });
  });
});
