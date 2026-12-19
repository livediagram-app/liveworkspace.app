import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import type {
  CardThreadsResponse,
  ItemHistoryResponse,
  ItemResponse,
  ItemsResponse,
  SheetsResponse,
} from '@liveplanner/api-schema';
import { itemPersonId, presetSetup } from '@liveplanner/items';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// The cards' reads need only a grant (docs/specs/015-api/api.md "Reading with a grant alone"): a link visitor with no
// identity (a plan shown as an Embed in a frame, or a share link before any identity exists) reads the cards, threads,
// history and sheets its share code reaches, scoped and redacted exactly as an identified holder of the same grant is.
// Before, the item reads asked for a caller first and answered 400 auth_required, so an embed showed a plan with no
// cards. Every write still needs a caller.

let sql: SqliteD1;

type Call = {
  method?: string;
  path: string;
  body?: unknown;
  owner?: string | null;
  code?: string;
  community?: boolean;
};

async function call<T = unknown>({
  method = 'GET',
  path,
  body,
  owner = null,
  code,
  community = false,
}: Call) {
  const pending: Promise<unknown>[] = [];
  const ctx = makeTestRouteContext(method, `/api/projects/d1${path}`, {
    env: sql.env,
    owner,
    ...(code ? { headers: { 'X-Share-Code': code } } : {}),
    ...(body === undefined ? {} : { body }),
    waitUntil: (p) => void pending.push(p),
  });
  // The plan's Community post, its link the share code this visitor came by.
  const res = await handleProjects(
    community && code ? { ...ctx, community: { code, open: true } } : ctx,
  );
  await Promise.all(pending);
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}

const ownerAdds = async (fields: Record<string, unknown>) =>
  (
    await call<ItemResponse>({
      method: 'POST',
      path: '/items',
      owner: 'owner',
      body: { type: 'task', fields },
    })
  ).body.item;

let bugId: string;
let taskId: string;

beforeEach(async () => {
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
    planBoard: presetSetup('bug-triage'),
  };
  sql.sql
    .prepare(`INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'Board', ?, 1)`)
    .run(JSON.stringify({ elements: [board] }));
  sql.sql.exec(`
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('t2', 'Other', '{"elements":[]}', 1);
    INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
      VALUES ('d1', 'owner', 'Plan', 1, 1, 1);
    INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('d1', 't1', 0, 1);
    INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('d1', 't2', 1, 1);
    INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('VIEW', 'd1', 'view', NULL, 1);
    INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('EDIT', 'd1', 'edit', NULL, 1);
    INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('TAB2', 'd1', 'view', 't2', 1);
  `);
  bugId = (await ownerAdds({ title: 'Bug', status: 'new' })).id;
  taskId = (await ownerAdds({ title: 'Task', status: 'new' })).id;
  // Tab t2 shows only the bug, as one Plan card.
  sql.sql.prepare(`UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't2'`).run(
    JSON.stringify({
      elements: [
        {
          id: 'c1',
          type: 'shape',
          shape: 'plan-card',
          x: 0,
          y: 0,
          width: 240,
          height: 120,
          planCard: { itemId: bugId },
        },
      ],
    }),
  );
});

describe('a link visitor with no identity', () => {
  it('reads every card with a whole-plan grant, as an identified holder of it does', async () => {
    const anonymous = await call<ItemsResponse>({ path: '/items', code: 'VIEW' });
    expect(anonymous.status).toBe(200);
    expect(anonymous.body.items.map((i) => i.id).sort()).toEqual([bugId, taskId].sort());
    const identified = await call<ItemsResponse>({ path: '/items', code: 'VIEW', owner: 'v' });
    expect(anonymous.body).toEqual(identified.body);
  });

  it('reads only the cards its tab shows with a tab-scoped grant, and must name that tab', async () => {
    const listed = await call<ItemsResponse>({ path: '/items?tabId=t2', code: 'TAB2' });
    expect(listed.status).toBe(200);
    expect(listed.body.items.map((i) => i.id)).toEqual([bugId]);
    expect((await call({ path: '/items', code: 'TAB2' })).status).toBe(404);
    expect((await call({ path: '/items?tabId=t1', code: 'TAB2' })).status).toBe(404);
    expect((await call({ path: `/items/${taskId}/history?tabId=t2`, code: 'TAB2' })).status).toBe(
      404,
    );
  });

  it('is refused with no grant, as before', async () => {
    const res = await call<{ error: string }>({ path: '/items' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('auth_required');
    expect((await call({ path: '/items', code: 'NOPE' })).status).toBe(400);
    expect((await call({ path: '/threads' })).status).toBe(400);
    expect((await call({ path: '/sheets' })).status).toBe(400);
    expect((await call({ path: `/items/${bugId}/history` })).status).toBe(400);
  });

  it('still needs a caller to write, whatever its grant', async () => {
    const create = await call<{ error: string }>({
      method: 'POST',
      path: '/items',
      code: 'EDIT',
      body: { type: 'task', fields: { title: 'Spam' } },
    });
    expect(create.status).toBe(400);
    expect(create.body.error).toBe('auth_required');
    expect(
      (
        await call({
          method: 'POST',
          path: `/items/${bugId}`,
          code: 'EDIT',
          body: { set: { title: 'x' } },
        })
      ).status,
    ).toBe(400);
    expect((await call({ method: 'DELETE', path: `/items/${bugId}`, code: 'EDIT' })).status).toBe(
      400,
    );
    expect(
      (
        await call({
          method: 'POST',
          path: `/items/${bugId}/threads`,
          code: 'EDIT',
          body: { text: 'hi' },
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await call({
          method: 'POST',
          path: '/sheets',
          code: 'EDIT',
          body: { tabId: 't1', title: 'S' },
        })
      ).status,
    ).toBe(400);
  });

  it("reads a card's history, threads and the plan's sheets, never marked as its own", async () => {
    const history = await call<ItemHistoryResponse>({
      path: `/items/${bugId}/history`,
      code: 'VIEW',
    });
    expect(history.status).toBe(200);
    expect(history.body.entries.length).toBeGreaterThan(0);
    expect(history.body.entries.every((e) => e.mine === undefined)).toBe(true);
    const threads = await call<CardThreadsResponse>({ path: '/threads', code: 'VIEW' });
    expect(threads.status).toBe(200);
    expect(threads.body.threads).toEqual([]);
    const sheets = await call<SheetsResponse>({ path: '/sheets', code: 'VIEW' });
    expect(sheets.status).toBe(200);
  });

  it("reads through a Community post's link redacted, as an identified visitor does", async () => {
    const anonymous = await call<ItemsResponse>({ path: '/items', code: 'VIEW', community: true });
    expect(anonymous.status).toBe(200);
    const ownerPerson = await itemPersonId('owner');
    expect(anonymous.body.items).toHaveLength(2);
    for (const item of anonymous.body.items) {
      expect(item.createdBy.id).not.toBe(ownerPerson);
      expect(item.createdBy.name).not.toBe('Webber');
    }
    const identified = await call<ItemsResponse>({
      path: '/items',
      code: 'VIEW',
      owner: 'v',
      community: true,
    });
    expect(anonymous.body).toEqual(identified.body);
    // A Community link is content only: its threads and history stay closed.
    expect((await call({ path: '/threads', code: 'VIEW', community: true })).status).not.toBe(200);
  });
});
