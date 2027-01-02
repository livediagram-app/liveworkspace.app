// The apps whose items take a share link to one tab (liveworkspace/docs/specs/021-mcp/mcp.md "A link to one tab"), as
// near a real connection as a test gets: each app's own tools over its own api routes and item storage, with the grant
// the index would give read from a test link. Not a `.test.ts` file, so vitest doesn't collect it.
import type { DatabaseSync } from 'node:sqlite';
import { vi } from 'vitest';
import { appFetcher } from '../app-workers';
import type { AppId } from '../apps';

type Grant = { item: string; level: string; tab: string | null; shareCode: string | null };
type Ctx = { segments: string[]; url: URL; waitUntil?: unknown };
type Options = Record<string, unknown>;
type Routes = {
  sqliteD1: (base?: never) => { env: object; sql: DatabaseSync };
  context: (method: string, path: string, opts: never) => unknown;
  item: (ctx: never) => Promise<Response>;
};

const ROUTES: Partial<Record<AppId, () => Promise<Routes>>> = {
  liveplanner: async () => ({
    sqliteD1: (await import('../../../../../liveplanner/apps/api/src/test-sqlite-d1')).sqliteD1,
    context: (await import('../../../../../liveplanner/apps/api/src/routes/test-route-context'))
      .makeTestRouteContext,
    item: (await import('../../../../../liveplanner/apps/api/src/routes/projects')).handleProjects,
  }),
  livediagram: async () => ({
    sqliteD1: (await import('../../../../../livediagram/apps/api/src/test-sqlite-d1')).sqliteD1,
    context: (await import('../../../../../livediagram/apps/api/src/routes/test-route-context'))
      .makeTestRouteContext,
    item: (await import('../../../../../livediagram/apps/api/src/routes/documents'))
      .handleDocuments,
  }),
  livedocuments: async () => ({
    sqliteD1: (await import('../../../../../livedocuments/apps/api/src/test-sqlite-d1')).sqliteD1,
    context: (await import('../../../../../livedocuments/apps/api/src/routes/test-route-context'))
      .makeTestRouteContext,
    item: (await import('../../../../../livedocuments/apps/api/src/routes/documents'))
      .handleDocuments,
  }),
  livedesign: async () => ({
    sqliteD1: (await import('../../../../../livedesign/apps/api/src/test-sqlite-d1')).sqliteD1,
    context: (await import('../../../../../livedesign/apps/api/src/routes/test-route-context'))
      .makeTestRouteContext,
    item: (await import('../../../../../livedesign/apps/api/src/routes/designs')).handleDesigns,
  }),
  liveknowledge: async () => ({
    sqliteD1: (await import('../../../../../liveknowledge/apps/api/src/test-sqlite-d1')).sqliteD1,
    context: (await import('../../../../../liveknowledge/apps/api/src/routes/test-route-context'))
      .makeTestRouteContext,
    item: (await import('../../../../../liveknowledge/apps/api/src/routes/documents'))
      .handleDocuments,
  }),
  livesites: async () => ({
    sqliteD1: (await import('../../../../../livesites/apps/api/src/test-sqlite-d1')).sqliteD1,
    context: (await import('../../../../../livesites/apps/api/src/routes/test-route-context'))
      .makeTestRouteContext,
    item: (await import('../../../../../livesites/apps/api/src/routes/sites')).handleSites,
  }),
};

// Each app's words for its item, and its tables.
const ITEMS: Partial<Record<AppId, { noun: string; collection: string; table: string }>> = {
  liveplanner: { noun: 'project', collection: 'projects', table: 'plan' },
  livediagram: { noun: 'document', collection: 'documents', table: 'document' },
  livedocuments: { noun: 'document', collection: 'documents', table: 'document' },
  livedesign: { noun: 'design', collection: 'designs', table: 'design' },
  liveknowledge: { noun: 'document', collection: 'documents', table: 'document' },
  livesites: { noun: 'site', collection: 'sites', table: 'site' },
};

export const ITEM = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
export const OPEN = { id: 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb', name: 'Money' };
export const HIDDEN = { id: 'cccccccc-3333-4333-8333-cccccccccccc', name: 'Private notes' };
export const NOWHERE = 'dddddddd-4444-4444-8444-dddddddddddd';
const CODE = 'ONETAB22';
const SITE = 'https://www.example.com';
const OWNER = 'user_ada';
const READER = 'user_bo';

export type Level = 'view' | 'participate' | 'edit';
export type ToolAnswer = { isError: boolean; text: string };

const exec = {
  waitUntil: () => {},
  passThroughOnException: () => {},
} as unknown as ExecutionContext;

/** Loads an app's tools and api routes, before the tests that call them: all its modules, which on a CI runner with no
 *  transform cache has taken 13 s, where a test has 5 s. Later calls for the same app cost nothing. */
export async function loadApp(app: AppId): Promise<void> {
  await ROUTES[app]!();
  // The app's package loads on its first request, whatever that asks for (app-workers.ts).
  await appFetcher(app, {} as never, exec).fetch('https://app.internal/');
}

/** One app with one item of two tabs (`contents`), its tools called as its owner, as somebody its link gives one tab,
 *  or as somebody with the whole item. */
export async function oneTabWorld(app: AppId, contents: { open: unknown; hidden: unknown }) {
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  const routes = await ROUTES[app]!();
  const { noun, collection, table } = ITEMS[app]!;
  const db = routes.sqliteD1();
  // Some apps' tabs keep a count of their elements.
  const counted = db.sql
    .prepare('PRAGMA table_info(tabs)')
    .all()
    .some((c) => c.name === 'element_count');
  const [column, count] = counted ? [', element_count', ', 1'] : ['', ''];
  const json = (v: unknown) => JSON.stringify(v).replaceAll("'", "''");
  db.sql.exec(`
    INSERT INTO test_${table}s (id, owner_id, name, saved_at, created_at) VALUES ('${ITEM}', '${OWNER}', 'Team budget', 1, 1);
    INSERT INTO tabs (id, name, data, updated_at${column}) VALUES ('${HIDDEN.id}', '${HIDDEN.name}', '${json(contents.hidden)}', 1${count}), ('${OPEN.id}', '${OPEN.name}', '${json(contents.open)}', 1${count});
    INSERT INTO ${table}_tabs (${table}_id, tab_id, order_index, added_at) VALUES ('${ITEM}', '${HIDDEN.id}', 0, 1), ('${ITEM}', '${OPEN.id}', 1, 1);
  `);
  const calls: string[] = [];
  let grant: Grant = { item: ITEM, level: 'edit', tab: null, shareCode: null };
  let who = OWNER;
  const waiting: Promise<unknown>[] = [];

  async function api(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = `${url.pathname}${url.search}`;
    if (path.startsWith('/api/events')) return new Response(null, { status: 204 });
    calls.push(`${request.method} ${path}`);
    if (url.pathname === `/api/share/${CODE}`)
      return Response.json({
        [noun]: { id: ITEM, name: 'Team budget' },
        role: grant.level,
        tabId: grant.tab,
      });
    if (url.pathname === '/api/teams') return Response.json({ teams: [] });
    const text = await request.text();
    const opts: Options = {
      env: db.env,
      owner: who,
      verifiedUserId: who,
      token: { id: 'tok_1', readOnly: false },
      headers: Object.fromEntries(request.headers),
      grant: { ...grant, team: null, sub: who },
      waitUntil: (p: Promise<unknown>) => void waiting.push(p.catch(() => {})),
      ...(text ? { body: JSON.parse(text) as unknown } : {}),
    };
    const ctx = routes.context(request.method, path, opts as never) as Ctx;
    if (ctx.segments[1] === collection) return routes.item(ctx as never);
    return Response.json({ error: 'not_found' }, { status: 404 });
  }

  const worker = appFetcher(
    app,
    {
      API: { fetch: (i: RequestInfo, init?: RequestInit) => api(new Request(i, init)) },
      CONSENT_BASE_URL: SITE,
    } as never,
    exec,
  );

  /** The app's own tool on the item, by its id (`address` false) or by the link's address. */
  async function tool(
    name: string,
    args: Record<string, unknown> = {},
    address = false,
  ): Promise<ToolAnswer> {
    const response = await worker.fetch('https://app.internal/mcp', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer lwt_bo',
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name,
          arguments: {
            [`${noun}Id`]: address ? `${SITE}/${noun}/shared?s=${CODE}` : ITEM,
            ...args,
          },
        },
      }),
    });
    const body = await response.json<{
      result?: { isError?: boolean; content: { text?: string }[] };
      error?: { message: string };
    }>();
    await Promise.all(waiting.splice(0));
    if (!body.result) throw new Error(`${name}: ${body.error?.message ?? response.status}`);
    return {
      isError: body.result.isError === true,
      text: body.result.content.map((c) => c.text ?? '').join('\n'),
    };
  }

  return {
    calls,
    tool,
    sql: db.sql,
    asOwner: () => {
      who = OWNER;
      grant = { item: ITEM, level: 'edit', tab: null, shareCode: null };
    },
    /** Somebody the item is shared with whole. */
    asWhole: (level: Level) => {
      who = READER;
      grant = { item: ITEM, level, tab: null, shareCode: CODE };
    },
    /** Somebody a link gives the `OPEN` tab alone. */
    asOneTab: (level: Level, tab: string = OPEN.id) => {
      who = READER;
      grant = { item: ITEM, level, tab, shareCode: CODE };
    },
  };
}

export type World = Awaited<ReturnType<typeof oneTabWorld>>;

/** A refusal with the id or name it was given taken out, so two refusals are compared by their words alone. */
export const wordsWithout = (answer: ToolAnswer, given: string) =>
  answer.text.replaceAll(given, '…');
