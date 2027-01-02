// What other people shared with the person, as near a real connection as a test gets (liveworkspace/docs/specs/021-mcp/
// mcp.md "Items shared with the person"): an assistant's calls go through this Worker's own entry into liveplanner's
// real MCP package, over liveplanner's real api routes and plan storage, which ask the real index, with its real links,
// grants and access rule. Only the account tokens, the accounts service's names and the picture renderer are stood in for.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { issueTokens } from '@liveworkspace/mcp-kit/oauth-tokens';
import {
  call as indexCall,
  h,
  makeItem,
  person,
  useHarness as indexHarness,
} from '../../index/src/test-support';
import { sqliteD1, type SqliteD1 } from '../../../../liveplanner/apps/api/src/test-sqlite-d1';
import { ACCOUNTS_ON } from '../../../../liveplanner/apps/api/src/test-accounts';
import { makeTestRouteContext } from '../../../../liveplanner/apps/api/src/routes/test-route-context';
import { handleProjects } from '../../../../liveplanner/apps/api/src/routes/projects';
import { resolvePlanGrant } from '../../../../liveplanner/apps/api/src/routes/plan-grant';
import { handleShare } from '../../../../liveplanner/apps/api/src/routes/share';
import { clearGrantCacheForTests } from '../../../../liveplanner/apps/api/src/index-service';
import { __forgetProfiles } from '../../../../liveplanner/apps/api/src/person/profiles';
import { APPS, type Binding } from './apps';
import { forgetCatalogues } from './app-client';
import { appFetcher } from './app-workers';
import { forgetBearers } from './bearer';
import type { Env } from './env';
import { keepGrant } from './grants';
import { oneMcp } from './one-mcp';

// liveplanner's tools reach the resvg renderer through ./image-result, which plain node cannot load.
vi.mock('../../../../liveplanner/apps/mcp/src/image-result', () => ({
  imageResult: () => ({ content: [{ type: 'text', text: 'stub image' }] }),
  tabPreview: async () => [],
}));

indexHarness();

const worker = oneMcp<Env>((e) => e);
const HOST = 'mcp.liveworkspace.test';
const SITE = 'http://localhost:3200';
// Each account token and whose it is. Ada shares; Bo's assistant finds.
const TOKENS: Record<string, { id: string; readOnly?: true }> = {
  lwt_ada: { id: 'user_ada' },
  lwt_bo: { id: 'user_bo' },
  lwt_bo_reads: { id: 'user_bo', readOnly: true },
  lwt_bo_docs: { id: 'user_bo' },
};

let sql: SqliteD1;
let apiCalls: string[];

// liveplanner's api: who the token is, the grant from the index, then the real routes.
async function plannerApi(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const who = TOKENS[request.headers.get('Authorization')?.replace('Bearer ', '') ?? ''];
  if (!who) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const path = `${url.pathname}${url.search}`;
  if (path === '/api/tokens/current') return Response.json({});
  apiCalls.push(`${request.method} ${path}`);
  if (who.readOnly && request.method !== 'GET')
    return Response.json({ error: 'read_only_token' }, { status: 403 });
  if (path === '/api/teams') return Response.json({ teams: [] });
  const text = await request.text();
  const headers = Object.fromEntries(request.headers);
  const ctx = makeTestRouteContext(request.method, path, {
    env: sql.env,
    owner: who.id,
    verifiedUserId: who.id,
    token: { id: `tok_${who.id}`, readOnly: who.readOnly === true },
    headers,
    grant: null,
    ...(text ? { body: JSON.parse(text) } : {}),
  });
  if (ctx.segments[1] === 'share') return handleShare(ctx);
  if (ctx.segments[1] !== 'projects') return Response.json({ error: 'not_found' }, { status: 404 });
  const id = ctx.segments[2];
  if (!id) {
    // The list is the worker's own, outside any plan.
    const { PLAN_DB: _inside, ...outside } = { ...sql.env };
    return handleProjects(Object.assign(ctx, { env: outside }));
  }
  const grant = await resolvePlanGrant(ctx, id);
  if (grant instanceof Response) return grant;
  return handleProjects({ ...ctx, grant });
}

function mockKV(): KVNamespace {
  const m = new Map<string, string>();
  return {
    get: async (k: string, type?: string): Promise<unknown> => {
      const v = m.get(k);
      if (v == null) return null;
      return type === 'json' ? JSON.parse(v) : v;
    },
    put: async (k: string, v: string) => void m.set(k, v),
    delete: async (k: string) => void m.delete(k),
  } as unknown as KVNamespace;
}

const quiet = {
  fetch: async (input: RequestInfo, init?: RequestInit) => {
    const { id, method } = await new Request(input, init).json<{ id: number; method: string }>();
    const result =
      method === 'tools/list'
        ? { tools: [] }
        : { content: [{ type: 'text', text: '{"documents":[]}' }] };
    return Response.json({ jsonrpc: '2.0', id, result });
  },
} as unknown as Fetcher;

const exec = {
  waitUntil: () => {},
  passThroughOnException: () => {},
} as unknown as ExecutionContext;
let env: Env;
let ada: { id: string; auth: string };
let bo: { id: string; auth: string };

beforeEach(async () => {
  forgetCatalogues();
  forgetBearers();
  clearGrantCacheForTests();
  __forgetProfiles();
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  apiCalls = [];
  const index = {
    fetch: (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      // The index as its route is mounted: its test caller's origin.
      return indexCallRaw(
        new Request(`https://liveworkspace.app${url.pathname}${url.search}`, request),
      );
    },
  };
  sql = sqliteD1({
    INDEX_ORIGIN: 'https://www.liveworkspace.app',
    INDEX_KEY: 'lp-key',
    INDEX: index,
    ...ACCOUNTS_ON,
  } as never);
  const api = {
    fetch: (input: RequestInfo, init?: RequestInit) => plannerApi(new Request(input, init)),
  };
  const OAUTH_KV = mockKV();
  env = {
    ...(Object.fromEntries(APPS.map((a) => [a.binding, quiet])) as Record<Binding, Fetcher>),
    LIVEPLANNER: appFetcher(
      'liveplanner',
      { API: api, OAUTH_KV, CONSENT_BASE_URL: SITE } as never,
      exec,
    ),
    OAUTH_KV,
    TOKEN_API: api as unknown as Fetcher,
    APIS: { LIVEPLANNER: api as unknown as Fetcher },
    APP_ORIGINS: { LIVEPLANNER: SITE },
  };
  // Accounts' answer for the owner's name; every other app call is accepted.
  h.appAnswer = (c) =>
    c.url.includes('/profiles/read')
      ? Response.json({
          profiles: [
            {
              id: 'user_ada',
              name: 'Ada Lovelace',
              color: null,
              picture: null,
              createdAt: 1,
              updatedAt: 1,
            },
          ],
        })
      : new Response(null, { status: 200 });
  ada = await person('user_ada');
  bo = await person('user_bo');
});
afterEach(() => vi.restoreAllMocks());

async function indexCallRaw(request: Request): Promise<Response> {
  const { default: index } = await import('../../index/src/index');
  return index.fetch(request, h.db.env, exec);
}

type Result = {
  content: { text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};

const connections = new Map<string, string>();
beforeEach(() => connections.clear());

async function tool(
  name: string,
  args: Record<string, unknown>,
  account = 'lwt_bo',
): Promise<Result> {
  let access = connections.get(account);
  if (!access) {
    access = (
      await issueTokens(env.OAUTH_KV, {
        upstream: account,
        clientId: 'c1',
        aud: `https://${HOST}/mcp`,
      })
    ).access_token;
    connections.set(account, access);
  }
  const response = await worker.fetch(
    new Request(`https://${HOST}/mcp`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${access}`,
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name, arguments: args },
      }),
    }),
    env,
    exec,
  );
  expect(response.status).toBe(200);
  return (await response.json<{ result: Result }>()).result;
}

const text = (r: Result) => r.content[0]!.text;
const found = async (args: Record<string, unknown>, account?: string) => {
  const result = await tool('find_items', args, account);
  return result.structuredContent as {
    count: number;
    items: Record<string, unknown>[];
    note?: string;
  };
};

const TAB = { elements: [] };
/** A plan of Ada's with a Budget sheet on its first tab and a second tab beside it. */
async function budgetPlan(title = 'Team budget', more: Record<string, unknown> = {}) {
  const { id } = await makeItem(ada.auth, { title, ...more });
  const t1 = `${id}-t1`;
  const t2 = `${id}-t2`;
  sql.sql.exec(`
    INSERT INTO test_plans (id, owner_id, name, saved_at, created_at) VALUES ('${id}', 'user_ada', '${title}', 1, 1);
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('${t1}', 'Money', '${JSON.stringify(TAB)}', 1), ('${t2}', 'Private notes', '${JSON.stringify(TAB)}', 1);
    INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('${id}', '${t1}', 0, 1), ('${id}', '${t2}', 1, 1);
  `);
  const made = await tool(
    'change_with_app_tool',
    {
      tool: 'add_sheet',
      ref: `plan:${id}`,
      arguments: {
        title: 'Budget',
        tabId: t1,
        rows: [
          ['Rent', '1200'],
          ['Food', '300'],
        ],
      },
    },
    'lwt_ada',
  );
  expect(made.isError, text(made)).toBeFalsy();
  return { id, t1, t2, ref: `plan:${id}` };
}

async function link(itemId: string, level: 'view' | 'participate' | 'edit', tabId?: string) {
  const res = await indexCall(`/items/${itemId}/share`, {
    method: 'POST',
    auth: ada.auth,
    body: { level, ...(tabId ? { tabId } : {}) },
  });
  expect(res.status).toBe(201);
  const { link: made } = await res.json<{ link: { code: string } }>();
  return { code: made.code, url: `${SITE}/project/shared?s=${made.code}` };
}
/** Bo opens the link in the browser, as the editor does. */
const open = (code: string) => indexCall(`/share/${code}`, { auth: bo.auth });
/** What the Explorer's Shared With Me page lists for Bo. */
const explorer = async () => {
  const page = await indexCall('/shared?app=liveplanner', { auth: bo.auth });
  const { shared } = await page.json<{ shared: { item: { id: string } }[] }>();
  return shared.map((s) => s.item.id);
};

const readSheet = (ref: string, account?: string) =>
  tool('read_with_app_tool', { tool: 'read_sheet', ref, arguments: { sheet: 'Budget' } }, account);
const writeCell = (ref: string, account?: string) =>
  tool(
    'change_with_app_tool',
    {
      tool: 'change_sheet',
      ref,
      arguments: { sheet: 'Budget', changes: [{ op: 'set', at: 'A3', rows: [['Travel']] }] },
    },
    account,
  );

describe('a sheet shared from another account', () => {
  it('is found by name, marked as shared, and its cells are read', async () => {
    const plan = await budgetPlan();
    const { code } = await link(plan.id, 'view');
    await open(code);

    const missed = await found({ query: 'team budget' });
    expect(missed.count).toBe(0);
    expect(missed.note).toContain('where "shared"');

    const shared = await found({ query: 'BUDGET team', where: 'shared' });
    expect(shared.items).toEqual([
      expect.objectContaining({
        ref: plan.ref,
        kind: 'plan',
        name: 'Team budget',
        library: 'shared',
        shared: true,
        role: 'view',
        owner: 'Ada Lovelace',
      }),
    ]);

    const cells = await readSheet(shared.items[0]!.ref as string);
    expect(cells.isError, text(cells)).toBeFalsy();
    expect(text(cells)).toContain('Rent');
    expect(text(cells)).toContain('1200');
    const whole = await tool('read_item', { ref: plan.ref });
    expect(whole.isError, text(whole)).toBeFalsy();
  });
});

describe('what is found', () => {
  it('is the Explorer’s Shared With Me exactly: opened, live links to other people’s items', async () => {
    const opened = await budgetPlan('Alpha plan');
    const sentOnly = await budgetPlan('Beta plan');
    const expired = await budgetPlan('Gamma plan');
    const trashed = await budgetPlan('Delta plan');
    const mine = await makeItem(bo.auth, { title: 'Epsilon plan' });
    for (const plan of [opened, expired, trashed]) await open((await link(plan.id, 'view')).code);
    await link(sentOnly.id, 'view');
    h.db.sql.prepare('UPDATE share_links SET expires_at = 1 WHERE item_id = ?').run(expired.id);
    await indexCall(`/items/${trashed.id}`, { method: 'DELETE', auth: ada.auth });

    const shared = await found({ where: 'shared' });
    expect(shared.items.map((i) => i.id)).toEqual([opened.id]);
    expect(shared.items.map((i) => i.id)).toEqual(await explorer());
    // Bo's own is his library's, and never marked as shared.
    const own = await found({ query: 'epsilon' });
    expect(own.items.map((i) => i.id)).toEqual([mine.id]);
    expect(own.items[0]).not.toHaveProperty('shared');
    expect(own).not.toHaveProperty('note');
    // Dismissed on the page, it is gone here too.
    await indexCall(`/shared/${opened.id}`, { method: 'DELETE', auth: bo.auth });
    expect((await found({ where: 'shared' })).count).toBe(0);
  });

  it('names no folder or space of the item, nor an owner where the page shows none', async () => {
    const team = await person('user_ada', { teams: [{ id: 'team_secret', name: 'Secret Team' }] });
    const made = await indexCall('/folders', {
      method: 'POST',
      auth: ada.auth,
      body: { name: 'Hidden folder' },
    });
    const { folder } = await made.json<{ folder: { id: string } }>();
    const filed = await budgetPlan('Filed plan', { folderId: folder.id });
    const { id } = await makeItem(team.auth, { title: 'Team plan', teamId: 'team_secret' });
    for (const item of [filed.id, id]) {
      const res = await indexCall(`/items/${item}/share`, {
        method: 'POST',
        auth: team.auth,
        body: { level: 'view' },
      });
      await open((await res.json<{ link: { code: string } }>()).link.code);
    }
    const shared = await found({ where: 'shared' });
    expect(shared.items.map((i) => [i.name, i.owner])).toEqual(
      expect.arrayContaining([
        ['Filed plan', 'Ada Lovelace'],
        ['Team plan', undefined],
      ]),
    );
    const read = text(await tool('read_item', { ref: filed.ref }));
    for (const said of [JSON.stringify(shared), read])
      for (const hidden of ['Hidden folder', folder.id, 'team_secret', 'Secret Team'])
        expect(said).not.toContain(hidden);
    // The folder's own name finds nothing for someone who can't see it.
    expect((await found({ where: 'shared', query: 'hidden' })).count).toBe(0);
  });
});

describe('a list cut at its limit', () => {
  it('says so, for shared items and the library alike, with no second list', async () => {
    for (let n = 1; n <= 22; n++) {
      const { id } = await makeItem(ada.auth, { title: `Shared plan ${n}` });
      await open((await link(id, 'view')).code);
      await makeItem(bo.auth, { title: `Own plan ${n}` });
    }
    for (const where of ['shared', 'library']) {
      apiCalls = [];
      const first = (await found({ where })) as { more?: string } & Awaited<
        ReturnType<typeof found>
      >;
      expect(first.count).toBe(20);
      expect(first.items).toHaveLength(20);
      expect(first.more).toContain('plan');
      expect(first.more).toContain('a higher limit (up to 50) or a narrower query');
      expect(apiCalls.filter((c) => c.startsWith('GET /api/projects'))).toHaveLength(1);
      const all = await found({ where, limit: 50 });
      expect(all.count).toBe(22);
      expect(all).not.toHaveProperty('more');
      expect(await found({ where, limit: 22 })).not.toHaveProperty('more');
    }
  });
});

describe('changes follow the role', () => {
  // A Participant takes part (fills cells) and reshapes nothing, as in the editor (share-roles.md).
  it.each([
    { level: 'edit', fills: true, renames: true },
    { level: 'participate', fills: true, renames: false },
    { level: 'view', fills: false, renames: false },
  ] as const)('with an $level link: $fills to a cell, $renames to its name', async (may) => {
    const plan = await budgetPlan();
    await open((await link(plan.id, may.level)).code);
    expect((await found({ where: 'shared' })).items[0]).toMatchObject({ role: may.level });
    expect((await readSheet(plan.ref)).isError).toBeFalsy();
    const wrote = await writeCell(plan.ref);
    expect(Boolean(wrote.isError), text(wrote)).toBe(!may.fills);
    expect(text(await readSheet(plan.ref)).includes('Travel')).toBe(may.fills);
    const renamed = await tool('rename_item', { ref: plan.ref, name: 'Renamed' });
    expect(Boolean(renamed.isError), text(renamed)).toBe(!may.renames);
    // Nobody the item is shared with puts it away or shares it on.
    for (const verb of ['trash_item', 'share_item'])
      expect((await tool(verb, { ref: plan.ref })).isError, verb).toBe(true);
    expect(text(await tool('read_item', { ref: plan.ref }))).toContain(
      may.renames ? '"Renamed"' : '"Team budget"',
    );
  });

  it('a share that was removed or turned down holds from the next call', async () => {
    const plan = await budgetPlan();
    const { code } = await link(plan.id, 'edit');
    await open(code);
    expect((await writeCell(plan.ref)).isError).toBeFalsy();
    await indexCall(`/share/${code}`, { method: 'PATCH', auth: ada.auth, body: { level: 'view' } });
    expect((await writeCell(plan.ref)).isError).toBe(true);
    expect((await readSheet(plan.ref)).isError).toBeFalsy();
    await indexCall(`/share/${code}`, { method: 'DELETE', auth: ada.auth });
    expect((await found({ where: 'shared', query: 'budget' })).count).toBe(0);
    for (const gone of [await readSheet(plan.ref), await tool('read_item', { ref: plan.ref })]) {
      expect(gone.isError).toBe(true);
      expect(text(gone)).toMatch(/(not|no longer) shared with you/);
      expect(text(gone)).not.toContain('Rent');
    }
  });
});

describe('a share link’s address', () => {
  it('is read by read_item and the editing tools, and lists the item afterwards as opening it does', async () => {
    const plan = await budgetPlan();
    const { url } = await link(plan.id, 'view');
    expect((await found({ where: 'shared' })).count).toBe(0);
    const read = await tool('read_item', { ref: url });
    expect(read.isError, text(read)).toBeFalsy();
    expect(text(read)).toContain('Team budget');
    for (const cells of [
      await readSheet(url),
      await tool('read_with_app_tool', {
        tool: 'read_sheet',
        arguments: { projectId: url, sheet: 'Budget' },
      }),
    ])
      expect(text(cells)).toContain('Rent');
    expect((await found({ where: 'shared' })).items.map((i) => i.id)).toEqual(await explorer());
    // The item's own address too, once it is reachable.
    expect((await tool('read_item', { ref: `${SITE}/project/${plan.id}` })).isError).toBeFalsy();
    const wrote = await writeCell(url);
    expect(wrote.isError).toBe(true);
    expect(text(wrote)).toContain('not change it');
  });

  it('on one tab opens that tab alone', async () => {
    const plan = await budgetPlan();
    const { url } = await link(plan.id, 'view', plan.t1);
    expect((await tool('read_item', { ref: url })).isError).toBeFalsy();
    const other = await tool('read_item', { ref: url, tabId: plan.t2 });
    expect(other.isError).toBe(true);
    const unknown = await tool('read_item', { ref: url, tabId: 'nowhere' });
    expect(text(other).replaceAll(plan.t2, '')).toBe(text(unknown).replaceAll('nowhere', ''));
    expect(text(other)).not.toContain('Private notes');
  });

  it('on one tab reads and changes its sheet, by its address and by the ref it is found with', async () => {
    const plan = await budgetPlan();
    const { url, code } = await link(plan.id, 'edit', plan.t1);
    expect(text(await readSheet(url))).toContain('Rent');
    await open(code);
    expect((await found({ where: 'shared' })).items[0]).toMatchObject({ ref: plan.ref });
    expect(text(await readSheet(plan.ref))).toContain('Rent');
    expect((await writeCell(plan.ref)).isError).toBeFalsy();
    expect(text(await readSheet(url))).toContain('Travel');
    const listed = await tool('read_with_app_tool', { tool: 'list_sheets', ref: plan.ref });
    expect(listed.isError, text(listed)).toBeFalsy();
  });

  it('behind a password is refused in words, and the connection stays signed in', async () => {
    const plan = await budgetPlan();
    const { url, code } = await link(plan.id, 'view');
    await indexCall(`/items/${plan.id}/share-password`, {
      method: 'PUT',
      auth: ada.auth,
      body: { password: 'correct horse' },
    });
    // Bo opens it in the browser with the password, so the page lists it, and so does this.
    await indexCall(`/share/${code}`, {
      auth: bo.auth,
      headers: { 'X-Share-Password': 'correct horse' },
    });
    expect((await found({ where: 'shared' })).items.map((i) => i.id)).toEqual(await explorer());
    // By its address, and by the ref it is found with.
    for (const ref of [url, plan.ref]) {
      const refused = await tool('read_item', { ref });
      expect(refused.isError).toBe(true);
      expect(text(refused)).toContain('behind a share password');
      expect(text(refused)).toContain('Never ask for the password');
    }
    expect((await found({})).count).toBe(0);
  });

  it('for people at certain email domains is refused in words', async () => {
    const plan = await budgetPlan();
    const { url } = await link(plan.id, 'view');
    await indexCall(`/items/${plan.id}/share-sign-in`, {
      method: 'PUT',
      auth: ada.auth,
      body: { requireAccount: true, domains: ['acme.com'] },
    });
    const refused = await tool('read_item', { ref: url });
    expect(refused.isError).toBe(true);
    expect(text(refused)).toContain('certain email domains');
  });

  it('that is dead, or on no app of the person’s, is refused in words', async () => {
    const plan = await budgetPlan();
    const { url, code } = await link(plan.id, 'view');
    await indexCall(`/share/${code}`, { method: 'DELETE', auth: ada.auth });
    expect(text(await tool('read_item', { ref: url }))).toContain('doesn’t open anything');
    expect(
      text(await tool('read_item', { ref: 'https://example.com/project/shared?s=A' })),
    ).toContain('isn’t an item’s in the person’s liveworkspace apps');
    expect(text(await tool('read_item', { ref: `${SITE}/explorer` }))).toContain(
      'isn’t the address of a plan here',
    );
  });
});

describe('a connection’s own limits', () => {
  it('that only reads changes nothing, on an Editor’s link too', async () => {
    const plan = await budgetPlan();
    await open((await link(plan.id, 'edit')).code);
    expect((await readSheet(plan.ref, 'lwt_bo_reads')).isError).toBeFalsy();
    const wrote = await writeCell(plan.ref, 'lwt_bo_reads');
    expect(wrote.isError).toBe(true);
    expect(text(await readSheet(plan.ref))).not.toContain('Travel');
  });

  it('that reaches only other apps finds and reads none of this one’s', async () => {
    const plan = await budgetPlan();
    const { url, code } = await link(plan.id, 'view');
    await open(code);
    await keepGrant(
      env.OAUTH_KV,
      'lwt_bo_docs',
      ['livedocuments'],
      APPS.map((a) => a.app),
    );
    apiCalls = [];
    expect((await found({ where: 'shared' }, 'lwt_bo_docs')).count).toBe(0);
    for (const ref of [plan.ref, url]) {
      const refused = await tool('read_item', { ref }, 'lwt_bo_docs');
      expect(refused.isError).toBe(true);
      expect(text(refused)).toContain('liveplanner');
    }
    expect(apiCalls).toEqual([]);
  });

  it('costs one list an app, whichever place is searched, and a miss asks for no second', async () => {
    await open((await link((await budgetPlan()).id, 'view')).code);
    for (const where of ['library', 'shared']) {
      apiCalls = [];
      await found({ where, query: 'zzz' });
      expect(apiCalls.filter((c) => c.startsWith('GET /api/projects'))).toHaveLength(1);
    }
  });
});
