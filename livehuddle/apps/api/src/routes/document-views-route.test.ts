import { describeViewsRoute } from '@liveworkspace/api-core/testing/views-route-suite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OVERVIEW_TAB_BATCH } from '@livehuddle/document-views';
import type { Element, ShapeKind } from '@livehuddle/document';
import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { captureTelemetry, TELEMETRY_ON } from '@liveworkspace/telemetry/testing';
import type { TelemetryWireEvent } from '@liveworkspace/telemetry';
import { getDocument } from '../db/documents';
import { answerOverview, parseViewQuery } from './document-views-route';
import { handleDocuments } from './documents';
import { makeTestRouteContext } from './test-route-context';

// Document views over REST on real SQLite (docs/specs/024-agents/document-views.md; blueprint "REST",
// R23 and R26): the gates, scope, refusals, headers and the Viewed event.

const OWNER = 'user_owner';
const box = (id: string, label: string, x = 0, extra: Record<string, unknown> = {}): Element => ({
  id,
  type: 'shape',
  shape: 'signpost',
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
  // A stored boundary (docs/specs/002-project-scope/not-in-livehuddle.md "The element engine", part 3).
  {
    id: 'frame-1',
    type: 'shape',
    shape: 'boundary' as ShapeKind,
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
  return handleDocuments(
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

async function setUp(extraTabs = 0, room?: unknown) {
  sent = captureTelemetry();
  const db = sqliteD1({
    ...TELEMETRY_ON,
    ...(room ? { DOCUMENT_ROOM: room } : {}),
  } as unknown as Partial<Env>);
  const tabs = [
    { id: 't1', name: 'Architecture', elements: ELEMENTS },
    ...Array.from({ length: extraTabs + 1 }, (_, i) => ({
      id: `t${i + 2}`,
      name: `Tab ${i + 2}`,
      elements: [box(`n${i}`, 'Note')],
    })),
  ];
  const created = await call(db, 'POST', '/api/documents', { id: 'D', name: 'Checkout', tabs });
  expect(created.status).toBe(201);
  return db;
}

const tabView = (db: SqliteD1, query: string, who: Who = {}) =>
  call(db, 'GET', `/api/documents/D/tabs/t1?${query}`, undefined, who);
const docView = (db: SqliteD1, query: string, who: Who = {}) =>
  call(db, 'GET', `/api/documents/D?${query}`, undefined, who);
let sent: TelemetryWireEvent[] = [];
const viewed = () =>
  sent
    .filter((e) => e.category === 'Agent' && e.action === 'Viewed')
    .map((e) => e.type)
    .sort();

let infos: unknown[][] = [];
afterEach(() => vi.restoreAllMocks());
const quiet = () => {
  infos = [];
  vi.spyOn(console, 'info').mockImplementation((...args: unknown[]) => void infos.push(args));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
};
const logged = (fingerprint: string) => infos.find((args) => args[0] === fingerprint)?.[1];

describeViewsRoute({
  item: 'document',
  getItem: getDocument,
  answerOverview,
  parseViewQuery: (url, scope) =>
    scope === 'tab' ? parseViewQuery(url, 'tab') : parseViewQuery(url, 'document'),
  makeTestRouteContext,
  box,
  ELEMENTS,
  settled,
  call,
  setUp,
  viewed,
  shape: 'signpost',
  lints: false,
  drawn: true,
  arrows: false,
});

describe('tab views over REST (R23)', () => {
  it('answers the outline as text with the tab revision, logs it and counts it (R26)', async () => {
    quiet();
    const db = await setUp();
    const res = await tabView(db, 'view=outline');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expect(res.headers.get('Cache-Control')).toBe('no-cache');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(res.headers.get('ETag')).toBe('W/"1"');
    const text = await res.text();
    expect(text.split('\n').slice(0, 4)).toEqual([
      'tab t1 "Architecture" · 6 elements: 5 boxes, 1 arrow · 2 unknown · threads 1 open/1 · rev 1',
      '? boundary frame-1 "Services"',
      'signpost orders "Orders service" comments=1 open',
      'signpost payments "Payments"',
    ]);
    expect(logged('[views] rendered outline')).toMatchObject({ doc: 'D', tab: 't1', elements: 6 });
    await settled();
    expect(viewed()).toEqual(['Outline']);
  });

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
    // A stored boundary (part 3) and a stored arrow (part 4) count too: kinds the views no longer know.
    expect(logged('[views] unknown kinds')).toEqual({
      tab: 't1',
      arrow: 1,
      hologram: 1,
      'shape:blob': 1,
      'shape:boundary': 1,
    });
  });
});

// The lint left livehuddle with the diagram shapes (not-in-livehuddle.md "The element engine", part 5, D32):
// `view=lint` is an unknown view, at both doors.
describe('view=lint over REST', () => {
  it('is refused as an unknown view, behind the read gate as before', async () => {
    quiet();
    const db = await setUp();
    const res = await tabView(db, 'view=lint');
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      error: 'unknown_view',
      message: expect.stringContaining('view takes outline'),
    });
    await settled();
    expect(viewed()).toEqual([]);
  });
});

describe('ref refusals over REST (R4, R5, E17, E18)', () => {
  it('takes a stored arrow as a subtree like any retired element (VW41, part 4 of the element engine)', async () => {
    quiet();
    const db = await setUp();
    const res = await tabView(db, 'view=layout&only=arrow-1');
    expect(res.status).toBe(200);
    expect((await res.text()).split('\n').at(-1)).toBe('arrow-1 no geometry');
  });
});

describe('parseViewQuery (VW43)', () => {
  const parse = (query: string, scope: 'tab' | 'document' = 'tab') => {
    const url = new URL(`https://x/api?${query}`);
    return scope === 'tab' ? parseViewQuery(url, 'tab') : parseViewQuery(url, 'document');
  };
  const refusal = async (query: string, scope: 'tab' | 'document' = 'tab') => {
    const res = parse(query, scope);
    if (!(res instanceof Response)) throw new Error(query);
    expect(res.status).toBe(400);
    return res.json();
  };

  it('refuses views the door does not serve, naming diff, and lint as unknown', async () => {
    quiet();
    expect(await refusal('view=diff')).toEqual({
      error: 'unknown_view',
      message: 'diff has no api door: compare two reads of the tab',
    });
    for (const scope of ['tab', 'document'] as const)
      expect(await refusal('view=lint', scope)).toMatchObject({
        error: 'unknown_view',
        message: expect.stringMatching(/^view takes /),
      });
    expect(await refusal('view=overview')).toMatchObject({
      error: 'unknown_view',
      message: expect.stringContaining('outline, graph'),
    });
    expect(await refusal('view=outline', 'document')).toEqual({
      error: 'unknown_view',
      message: 'view takes overview here',
    });
    expect(logged('[views] invalid request')).toEqual({ parameter: 'view', error: 'unknown_view' });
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
      '  tab t1 "Architecture" · 6 elements: 5 boxes, 1 arrow · 2 unknown · threads 1 open/1 · rev 1',
    );
    expect(lines).toHaveLength(11);
    expect(logged('[views] overview')).toMatchObject({ doc: 'D', tabs: 10, batches: 2 });
    await settled();
    expect(viewed()).toEqual(['Overview']);
  });
});

describe('views behind the read gate (E22, E23, E25)', () => {
  it('scopes a tab-scoped visitor to its tab, never reading the others', async () => {
    quiet();
    const db = await setUp();
    testShareLink(db, 'D', 'SCOPED', 'view', 't2');
    const who = { owner: 'guest', headers: { 'X-Share-Code': 'SCOPED' } };
    expect((await tabView(db, 'view=outline', who)).status).toBe(404);
    const lines = (await (await docView(db, 'view=overview', who)).text()).split('\n');
    expect(lines.slice(1)).toEqual([
      '  tab t1 (out of scope)',
      '  tab t2 "Tab 2" · 1 element: 1 box · rev 1',
    ]);
    expect(logged('[views] overview')).toMatchObject({ batches: 1 });
  });
});
