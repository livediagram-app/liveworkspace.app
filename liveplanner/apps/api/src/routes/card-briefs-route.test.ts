import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
// The index, asked whether the writer opens another plan (cross-plan-write.ts), and the space its grant names:
// answered per test.
const grants = vi.hoisted(() => ({
  open: new Set<string>(),
  tab: new Set<string>(),
  space: new Map<string, { team: string | null; owner?: string } | null>(),
}));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  requestGrant: async (_env: unknown, _caller: unknown, plan: string) =>
    grants.open.has(plan)
      ? {
          ok: true,
          grant: {
            grant: 'g',
            level: 'view',
            tabId: grants.tab.has(plan) ? 't9' : null,
            expiresAt: Date.now() + 60_000,
          },
        }
      : { ok: false, status: 404, error: 'not_found' },
  verifyGrant: async (_env: unknown, _token: string, plan: string) =>
    grants.space.get(plan) ?? null,
}));
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import type {
  BackLinksResponse,
  CardBriefsResponse,
  ItemResponse,
  ItemTypesResponse,
} from '@liveplanner/api-schema';
import { ITEM_TYPES, TRASH_STATUS, presetSetup, type Item } from '@liveplanner/items';
import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import { recordBackLinks } from '../plan-room/cross-plan-links';
import type { PlanGrant } from '../index-service';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// docs/specs/026-plan/item-types.md "Card fields across plans": the card briefs a link in another plan reads, with the
// reader's own access; the back-links door; and the write checks on a link into another plan.

let sql: SqliteD1;

type Who = { owner?: string | null; code?: string; agent?: boolean; grant?: PlanGrant };

async function call<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  who: Who = {},
  plan = 'p1',
) {
  const pending: Promise<unknown>[] = [];
  const ctx = makeTestRouteContext(method, `/api/projects/${plan}${path}`, {
    env: sql.env,
    owner: who.owner === undefined ? 'owner' : who.owner,
    ...(who.code ? { headers: { 'X-Share-Code': who.code } } : {}),
    ...(who.agent ? { token: { id: 'tok-1' } } : {}),
    ...(who.grant ? { grant: who.grant } : {}),
    ...(body === undefined ? {} : { body }),
    waitUntil: (p) => void pending.push(p),
  });
  const res = await handleProjects(ctx);
  await Promise.all(pending);
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}

const make = async (fields: Item['fields'], type = 'task') =>
  (await call<ItemResponse>('POST', '/items', { type, fields })).body.item;

const TASK = ITEM_TYPES.find((t) => t.id === 'task')!;
const FIXES = {
  id: 'f-fixes',
  label: 'Fixes',
  kind: 'card',
  linkType: 'work-item',
  linkPlan: 'p2',
  multiple: true,
};
const catalogue = (field: Record<string, unknown> = FIXES) => ({
  version: 1,
  types: [
    { ...TASK, fields: [...TASK.fields, field['id']], custom: [...(TASK.custom ?? []), field] },
  ],
});

// The owner's grant on p1 as the index signs it now, naming the plan's team and owner (its space).
// `owner` null: a grant signed before grants named the owner.
const ownGrant = (team: string | null = null, owner: string | null = 'owner'): PlanGrant => ({
  item: 'p1',
  level: 'edit',
  tab: null,
  sub: 'owner',
  team,
  ...(owner === null ? {} : { owner }),
  exp: Math.floor(Date.now() / 1000) + 600,
  shareCode: null,
  token: 'test-grant:p1:owner',
});

beforeEach(() => {
  grants.open = new Set(['p2']);
  grants.tab = new Set();
  grants.space = new Map([['p2', { team: null, owner: 'owner' }]]);
  sql = sqliteD1();
  (sql.env as unknown as { PLAN_ROOM: unknown }).PLAN_ROOM = {
    idFromName: (n: string) => n,
    get: () => ({ fetch: async () => new Response(null, { status: 204 }) }),
  };
  clearTestProfiles();
  setTestProfile('owner', 'Webber', '#3b82f6');
  const board = {
    id: 'b1',
    type: 'shape',
    shape: 'plan-board',
    x: 0,
    y: 0,
    width: 800,
    height: 500,
    planBoard: presetSetup('kanban'),
  };
  sql.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                VALUES ('p1', 'owner', 'Feedback', 1, 1, 1)`);
  sql.sql
    .prepare(`INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'Board', ?, 1)`)
    .run(JSON.stringify({ elements: [board] }));
  sql.sql.exec(
    `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('p1', 't1', 0, 1)`,
  );
  // The other plan, the Work Tracker its cards link to.
  sql.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                VALUES ('p2', 'owner', 'Tracker', 1, 1, 1)`);
  testShareLink(sql, 'p1', 'LOOK', 'view');
  testShareLink(sql, 'p1', 'TAB1', 'edit', 'never', 't1');
});

describe('GET /card-briefs', () => {
  it('answers each card as a link shows it: ref, title, column, done, trashed; and the missing ids', async () => {
    const a = await make({ title: 'Fix login', status: 'todo' });
    const b = await make({ title: 'Ship it', status: 'done' });
    const c = await make({ title: 'Gone soon', status: TRASH_STATUS });
    const res = await call<CardBriefsResponse>(
      'GET',
      `/card-briefs?ids=${a.id},${b.id},${c.id},nope`,
    );
    expect(res.status).toBe(200);
    expect(res.body.plan).toEqual({ id: 'p1', name: 'Feedback' });
    expect(res.body.missing).toEqual(['nope']);
    const [ra, rb, rc] = res.body.cards;
    expect(ra).toMatchObject({ id: a.id, title: 'Fix login', done: false, type: 'task' });
    expect(ra!.ref).toMatch(/^(#|[A-Z]+-)\d+$/);
    expect(ra!.column).not.toBe('');
    expect(rb).toMatchObject({ title: 'Ship it', done: true });
    expect(rc).toMatchObject({ trashed: true });
    // Never a description or other field.
    expect(Object.keys(ra!).sort()).toEqual([
      'column',
      'done',
      'id',
      'key',
      'ref',
      'title',
      'type',
    ]);
    expect(res.body.types.map((t) => t.id)).toEqual(['task']);
  });

  it('searches live cards by number, ref or title, of the types asked', async () => {
    const a = await make({ title: 'Fix login on Safari', status: 'todo' });
    await make({ title: 'Archive me', status: 'todo', archived: true });
    await make({ title: 'Trash me', status: TRASH_STATUS });
    const byTitle = await call<CardBriefsResponse>('GET', '/card-briefs?q=safari');
    expect(byTitle.body.cards.map((c) => c.id)).toEqual([a.id]);
    const byNumber = await call<CardBriefsResponse>('GET', `/card-briefs?q=%23${a.key}`);
    expect(byNumber.body.cards.map((c) => c.id)).toContain(a.id);
    const all = await call<CardBriefsResponse>('GET', '/card-briefs?q=');
    expect(all.body.cards.map((c) => c.title)).toEqual(['Fix login on Safari']);
    const otherType = await call<CardBriefsResponse>('GET', '/card-briefs?q=&types=bug');
    expect(otherType.body.cards).toEqual([]);
    expect(otherType.body.types.map((t) => t.id)).toEqual(['bug']);
  });

  it('is read with the reader’s own grant: a view link reads, a tab link and no one are refused', async () => {
    const a = await make({ title: 'A' });
    expect(
      (await call('GET', `/card-briefs?ids=${a.id}`, undefined, { owner: 'v', code: 'LOOK' }))
        .status,
    ).toBe(200);
    expect(
      (await call('GET', `/card-briefs?ids=${a.id}`, undefined, { owner: 'v', code: 'TAB1' }))
        .status,
    ).toBe(403);
    expect(
      (await call('GET', `/card-briefs?ids=${a.id}`, undefined, { owner: 'stranger' })).status,
    ).toBe(403);
    // An agent's token with access reads too.
    expect((await call('GET', `/card-briefs?ids=${a.id}`, undefined, { agent: true })).status).toBe(
      200,
    );
  });

  it('refuses a read naming nothing, too many ids, a long search or bad types', async () => {
    expect((await call('GET', '/card-briefs')).status).toBe(400);
    const ids = Array.from({ length: 101 }, (_, i) => `i${i}`).join(',');
    expect((await call('GET', `/card-briefs?ids=${ids}`)).status).toBe(400);
    expect((await call('GET', `/card-briefs?q=${'x'.repeat(201)}`)).status).toBe(400);
    expect((await call('GET', '/card-briefs?q=&types=a%20b')).status).toBe(400);
    expect((await call('POST', '/card-briefs')).status).toBe(405);
  });
});

describe('GET /items/:itemId/back-links', () => {
  it('lists the cards of other plans linking here, kept when the card goes', async () => {
    const a = await make({ title: 'WI' });
    await recordBackLinks(sql.env, 'p9', [{ target: a.id, item: 'f4', field: 'f-fixes' }], []);
    const res = await call<BackLinksResponse>('GET', `/items/${a.id}/back-links`);
    expect(res.body.links).toEqual([{ plan: 'p9', item: 'f4', field: 'f-fixes' }]);
    await recordBackLinks(sql.env, 'p9', [], [{ target: a.id, item: 'f4', field: 'f-fixes' }]);
    expect((await call<BackLinksResponse>('GET', `/items/${a.id}/back-links`)).body.links).toEqual(
      [],
    );
    expect(
      (await call('GET', `/items/${a.id}/back-links`, undefined, { owner: 'v', code: 'TAB1' }))
        .status,
    ).toBe(403);
    expect((await call('PUT', `/items/${a.id}/back-links`)).status).toBe(405);
  });

  it('answers an id that is no card of this plan as not found, links recorded for it or not', async () => {
    const elsewhere = await call<ItemResponse>(
      'POST',
      '/items',
      { type: 'task', fields: { title: 'In p2' } },
      {},
      'p2',
    );
    const id = elsewhere.body.item.id;
    await recordBackLinks(sql.env, 'p9', [{ target: id, item: 'f4', field: 'f-fixes' }], []);
    expect((await call('GET', `/items/${id}/back-links`)).status).toBe(404);
    expect((await call('GET', '/items/nope/back-links')).status).toBe(404);
  });
});

describe('writes linking to another plan', () => {
  let w1: string;
  let w2: string;
  beforeEach(async () => {
    const inP2 = async (title: string) =>
      (await call<ItemResponse>('POST', '/items', { type: 'task', fields: { title } }, {}, 'p2'))
        .body.item.id;
    w1 = await inP2('Work one');
    w2 = await inP2('Work two');
    const put = await call<ItemTypesResponse>(
      'PUT',
      '/item-types',
      { itemTypes: catalogue() },
      { grant: ownGrant() },
    );
    expect(put.status).toBe(200);
  });

  it('take cards the writer can open in that plan', async () => {
    const res = await call<ItemResponse>('POST', '/items', {
      type: 'task',
      fields: { title: 'F-4', 'f-fixes': [w1] },
    });
    expect(res.status).toBe(201);
    const patched = await call('POST', `/items/${res.body.item.id}`, {
      set: { 'f-fixes': [w1, w2] },
    });
    expect(patched.status).toBe(200);
  });

  it('refuse a plan the writer can’t open, or one open only for a tab', async () => {
    grants.open = new Set();
    const res = await call<{ error: string }>('POST', '/items', {
      type: 'task',
      fields: { title: 'F-4', 'f-fixes': [w1] },
    });
    expect(res).toMatchObject({ status: 403, body: { error: 'link_plan_unreadable' } });
    grants.open = new Set(['p2']);
    grants.tab = new Set(['p2']);
    expect(
      (await call('POST', '/items', { type: 'task', fields: { title: 'X', 'f-fixes': [w1] } }))
        .status,
    ).toBe(403);
  });

  it('refuse an id that is no card there, and never check a removal', async () => {
    const res = await call<{ error: string; field: string }>('POST', '/items', {
      type: 'task',
      fields: { title: 'F-4', 'f-fixes': [w1, 'w404'] },
    });
    expect(res).toMatchObject({
      status: 400,
      body: { error: 'link_card_missing', field: 'f-fixes' },
    });
    const ok = await call<ItemResponse>('POST', '/items', {
      type: 'task',
      fields: { title: 'F-5', 'f-fixes': [w1] },
    });
    // The writer loses access: removing the link still lands.
    grants.open = new Set();
    expect(
      (await call('POST', `/items/${ok.body.item.id}`, { set: { 'f-fixes': [] } })).status,
    ).toBe(200);
    // A write not touching the field pays for nothing.
    expect(
      (await call('POST', `/items/${ok.body.item.id}`, { set: { title: 'Renamed' } })).status,
    ).toBe(200);
  });

  it('keep taking cards in a field set before its plan left this space', async () => {
    // Work Tracker moved into a team since the field was set: the field keeps working as saved.
    grants.space = new Map([['p2', { team: 'T', owner: 'owner' }]]);
    const res = await call<ItemResponse>('POST', '/items', {
      type: 'task',
      fields: { title: 'F-6', 'f-fixes': [w1] },
    });
    expect(res.status).toBe(201);
    expect(
      (await call('POST', `/items/${res.body.item.id}`, { set: { 'f-fixes': [w1, w2] } })).status,
    ).toBe(200);
  });
});

describe('PUT /item-types with a field linking to another plan', () => {
  const put = (itemTypes: unknown, grant: PlanGrant = ownGrant()) =>
    call<{ error?: string; message?: string }>('PUT', '/item-types', { itemTypes }, { grant });

  it('needs the person to open that plan, and never this one', async () => {
    grants.open = new Set();
    expect((await put(catalogue())).status).toBe(403);
    expect((await put(catalogue({ ...FIXES, linkPlan: 'p1' }))).status).toBe(400);
    grants.open = new Set(['p2']);
    expect((await put(catalogue())).status).toBe(200);
    // Unchanged afterwards, it is not asked again.
    grants.open = new Set();
    expect((await put({ ...catalogue(), types: catalogue().types })).status).toBe(200);
  });

  it('takes a plan in this plan’s space: the same owner’s own, or the same team’s', async () => {
    expect((await put(catalogue())).status).toBe(200);
    grants.space.set('p2', { team: 'T', owner: 'someone' });
    expect((await put(catalogue({ ...FIXES, id: 'f-two' }), ownGrant('T'))).status).toBe(200);
  });

  it('refuses a plan in another space, with the reason', async () => {
    const refused = {
      status: 403,
      body: {
        error: 'link_plan_other_space',
        message:
          "That plan is in another space. A field can link only to plans in this plan's space.",
      },
    };
    // Another team's plan, from this personal plan.
    grants.space.set('p2', { team: 'T', owner: 'owner' });
    expect(await put(catalogue())).toMatchObject(refused);
    // Someone else's own plan.
    grants.space.set('p2', { team: null, owner: 'someone' });
    expect(await put(catalogue())).toMatchObject(refused);
    // A personal plan, from a team's plan.
    grants.space.set('p2', { team: null, owner: 'owner' });
    expect(await put(catalogue(), ownGrant('T'))).toMatchObject(refused);
    // A grant that doesn't verify, or this plan's naming no owner: never the same space.
    grants.space.delete('p2');
    expect(await put(catalogue())).toMatchObject(refused);
    grants.space.set('p2', { team: null, owner: 'owner' });
    expect(await put(catalogue(), ownGrant(null, null))).toMatchObject(refused);
    // Without the request's own grant on this plan, its space is unknown.
    expect(
      (await call('PUT', '/item-types', { itemTypes: catalogue() }, { owner: 'owner' })).status,
    ).toBe(403);
  });
});
