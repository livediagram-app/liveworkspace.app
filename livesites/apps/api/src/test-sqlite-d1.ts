import { DatabaseSync } from 'node:sqlite';
import { ItemDb } from '@liveworkspace/index-app';
import { migrateSiteSchema } from './site-room/site-schema';
import {
  bindTestRooms,
  nodeItemSql,
  nodeTransaction,
  testIndexGrant,
  testItemGrant,
  testListFolders,
  testOutboxFlush,
  testRequestGrant as requestTestGrant,
  testRoomNamespace,
  type TestGrantCaller,
} from '@liveworkspace/index-app/testing';
import type { AccessLevel } from '@livesites/api-schema';
import type { GrantCaller, GrantOutcome, SiteGrant } from './index-service';
import type { IndexClient, ShareAccess } from '@liveworkspace/index-client';
import type { Env, SiteEnv } from './types';

// A real store for tests: an in-memory SQLite database holding the sites' content (docs/specs/015-api/api.md
// "Storage"), which in production is each site's own Durable Object. Every site's tables sit in the one
// database, behind `env.SITE_DB`, so a test arranges and asserts on them through one handle, and a handler runs as
// it does inside a site's object. Foreign keys are on, as in the objects.
//
// `env.SITE_ROOM` answers the site RPCs (site-client.ts) from those same tables, and hands `fetch` (the room's
// relays) to the SITE_ROOM the test passed, if any. What the index holds in production (sites' rows, share
// links, folders) is scaffolded in TEMP tables below. `flush` drains what the sites owe the index and the media
// service (site-outbox.ts), as each site's alarm would.
//
// Not a `.test.ts` file, so vitest doesn't collect it as a suite.

export type SqliteD1 = {
  // The worker's bindings and the sites' (SITE_DB): every content module runs against it.
  env: SiteEnv;
  // The raw handle, for arranging rows and asserting on them directly.
  sql: DatabaseSync;
  // Drain the sites' outboxes now, as their alarms would.
  flush: () => Promise<void>;
};

export function sqliteD1(base: Partial<Env> = {}): SqliteD1 {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  const siteSql = nodeItemSql(sql);
  migrateSiteSchema((q) => siteSql.exec(q));
  // Test scaffolding for what the index holds in production (liveworkspace/docs/specs/004-index/one-explorer.md): `test_sites`
  // writes a started site's own row (what a create writes), and `test_share_links` holds the links the index
  // would grant through. `testGrantFor` (below) reads both, as the index's access rule does.
  sql.exec(`CREATE TEMP VIEW test_sites AS
    SELECT id, owner_id, name, team_id, source, saved_at, created_at, opens_in, tab_kind,
           0 AS shareable, NULL AS folder_id
      FROM site`);
  sql.exec(`CREATE TEMP TRIGGER test_sites_insert INSTEAD OF INSERT ON test_sites
    BEGIN
      INSERT INTO site (id, owner_id, name, team_id, source, saved_at, created_at, opens_in, tab_kind)
      VALUES (NEW.id, NEW.owner_id, COALESCE(NEW.name, ''), NEW.team_id, NEW.source, COALESCE(NEW.saved_at, 0),
              MAX(COALESCE(NEW.created_at, 1), 1), NEW.opens_in, NEW.tab_kind)
      ON CONFLICT (id) DO UPDATE SET owner_id = excluded.owner_id, name = excluded.name,
        team_id = excluded.team_id, source = excluded.source, saved_at = excluded.saved_at,
        created_at = excluded.created_at;
    END`);
  sql.exec(`CREATE TEMP TABLE test_folders (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, team_id TEXT NULL, parent_id TEXT NULL, name TEXT NOT NULL)`);
  sql.exec(`CREATE TEMP TABLE test_share_links (
    code TEXT PRIMARY KEY, site_id TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'edit', level TEXT NULL,
    tab_id TEXT NULL, created_at INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NULL, expiry TEXT NULL)`);

  // Drain what the sites owe the index and the media service now, as each site's alarm would.
  const flush = testOutboxFlush(sql, {
    itemColumn: 'site_id',
    mode: 'each',
    drain: async (id) => (await import('./site-room/site-outbox')).drainOutbox(env, id),
  });

  const siteDb = new ItemDb(siteSql, {
    transaction: nodeTransaction(sql),
    ensureSchema: () => {},
    onWrite: () => {},
  });
  const env = { ...base, SITE_DB: siteDb.asD1() } as unknown as SiteEnv;
  Object.defineProperty(env, TEST_GRANT_HOOK, {
    value: (siteId: string, who: TestGrantCaller) => testGrantFor(sql, siteId, who),
    enumerable: false,
  });
  Object.defineProperty(env, TEST_SQL, { value: sql, enumerable: false });
  // A test that sets env.SITE_ROOM later (its relay recorder) gets it wrapped the same way.
  bindTestRooms(env, 'SITE_ROOM', base.SITE_ROOM, (rooms) => testSiteRooms(env, sql, rooms));
  return { env, sql, flush };
}

const TEST_SQL = '__testSql';

// The index as a test's caller reaches it (index-service.ts `indexFor` and `requestGrant`, mocked with these): its
// grants by `testGrantFor`'s rule, and the folders in `test_folders` (a person's own, and their teams').
export function testIndexFor(env: unknown, caller: GrantCaller): IndexClient | null {
  const sql = (env as Record<string, unknown>)[TEST_SQL] as DatabaseSync | undefined;
  if (!sql) return null;
  const person = caller.kind === 'delegate' ? caller.personId : null;
  const teams = caller.kind === 'delegate' ? caller.teams : [];
  const client: Partial<IndexClient> = {
    grant: testIndexGrant((itemId, who) => testGrantFor(sql, itemId, who), person, teams),
    listFolders: testListFolders(sql, person, teams),
  };
  return client as IndexClient;
}

export async function testRequestGrant(
  env: unknown,
  caller: GrantCaller,
  siteId: string,
  share: ShareAccess | null,
): Promise<GrantOutcome> {
  return requestTestGrant(testIndexFor(env, caller), siteId, share);
}

// What the index would grant on a site in a test (test-route-context.ts): the owner and a member of its team
// edit; a live `test_share_links` code grants its level, on its tab. A create (no started design yet) is the
// caller's own. Null for anything else.
export const TEST_GRANT_HOOK = '__testGrant';

export type { TestGrantCaller };

function testGrantFor(sql: DatabaseSync, itemId: string, who: TestGrantCaller): SiteGrant | null {
  return testItemGrant(sql, itemId, who, {
    item: 'site',
    linkColumn: 'site_id',
    linkLevel: true,
  }) as SiteGrant | null;
}

// The site RPCs (site-client.ts) over the shared tables, and the room's `fetch` handed to the test's own
// SITE_ROOM (a recorder of relays), or answered 404 without one.
function testSiteRooms(
  env: SiteEnv,
  sql: DatabaseSync,
  rooms: DurableObjectNamespace | undefined,
): DurableObjectNamespace {
  // The site's Community post's link as the room reads it (site-room.ts communityOf).
  const communityOf = async (siteId: string) => {
    const cp = await import('./site-room/community-post');
    const post = await cp.readCommunityPost(env);
    if (!post) return null;
    const meta = await (await import('./site-room/site-content')).readSiteMeta(env, siteId);
    return { code: post.shareCode, open: cp.openCommunityCode(env, post, meta) === post.shareCode };
  };
  // The post when `code` is its open link (site-room.ts openPost).
  const openPost = async (siteId: string, code: string) => {
    const post = await communityOf(siteId);
    if (!post || post.code !== code || !post.open) return null;
    return (await import('./site-room/community-post')).readCommunityPost(env);
  };
  return testRoomNamespace(rooms, (id, roomOf) => ({
    outline: async (siteId: string) =>
      (await import('./site-room/site-content')).readSiteItemOutline(env, siteId),
    route: async (siteId: string, request: Request, identity: unknown) =>
      (await import('./site-room/site-route')).answerSiteRequest(
        env,
        request,
        identity as never,
        () => {},
        await communityOf(siteId),
      ),
    exportImage: async (
      siteId: string,
      query: { tabId: string | null; code: string | null; ifVersion: number | null },
    ) => {
      const { meta, savedAt } = await (
        await import('./site-room/site-content')
      ).readSiteHead(env, siteId);
      if (!meta) return { status: 'not_found' };
      // A Community post's link draws only while the post is open (site-room.ts exportImage).
      const post = query.code ? await communityOf(siteId) : null;
      const onPost = post !== null && post.code === query.code;
      if (onPost && !post.open) return { status: 'not_found' };
      if (query.ifVersion === savedAt) return { status: 'unchanged', version: savedAt };
      if (
        query.tabId !== null &&
        !(await (await import('./db/tabs')).siteHasTab(env, siteId, query.tabId))
      ) {
        return { status: 'not_found' };
      }
      const svg = await (
        await import('./thumbnail')
      ).drawSite(env, { id: siteId, name: meta.name }, query.tabId, { community: onPost });
      return svg === null
        ? { status: 'empty', version: savedAt }
        : {
            status: 'ok',
            body: svg,
            contentType: 'image/svg+xml; charset=utf-8',
            version: savedAt,
          };
    },
    servesImage: async (siteId: string, imageId: string, onlyTabId: string | null) =>
      (await import('./db/image-grants')).siteServesImage(env, siteId, imageId, onlyTabId),
    retainedImages: async (siteId: string, ids: string[]) =>
      (await import('./db/image-refs')).retainedImages(env, siteId, ids),
    grantOwnImages: async (_siteId: string, ids: string[], personId: string) =>
      (await import('./db/image-grants')).grantOwnImages(env, ids, personId, Date.now()),
    // The Drive file's two halves (site-room.ts exportFile and importFile).
    exportFile: async (siteId: string, query: { ifVersion: number | null }) =>
      (await import('./site-room/site-file')).exportSiteFile(env, siteId, query.ifVersion),
    // The data export's comment threads (site-room.ts exportComments).
    exportComments: async (siteId: string) =>
      (await import('./site-room/site-comments')).exportSiteComments(env, siteId),
    // The data export's visit tables (site-room.ts exportTables): the counts are the room's own storage, which this
    // stand-in has none of, so a site here has no visits yet (visits/visit-store.test.ts has the ones with some).
    exportTables: async (siteId: string) =>
      (await (await import('./site-room/site-content')).readSiteMeta(env, siteId))
        ? { status: 'ok', tables: [] }
        : { status: 'not_found' },
    importFile: async (siteId: string, file: unknown) =>
      (await import('./site-room/site-file')).importSiteFile(env, siteId, file as never),
    hasTab: async (siteId: string, tabId: string) =>
      (await import('./db/tabs')).siteHasTab(env, siteId, tabId),
    exportCopy: async (
      siteId: string,
      onlyTabId: string | null,
      copier: { by: string | null; code: string | null } | null,
    ) => {
      const post = copier?.code ? await communityOf(siteId) : null;
      const community = post !== null && post.open && post.code === copier?.code;
      const copy = await (
        await import('./site-room/site-content')
      ).exportSiteCopy(env, siteId, onlyTabId, copier?.by ?? null, community);
      return copy ? { copy, community } : null;
    },
    community: (siteId: string) => communityOf(siteId),
    communityPostTitle: async (siteId: string, code: string) =>
      (await openPost(siteId, code))?.title ?? null,
    communityListing: async (siteId: string, code: string) => {
      const stored = await openPost(siteId, code);
      if (!stored) return null;
      const cp = await import('./site-room/community-post');
      return { postId: stored.postId, author: await cp.communityPostAuthor(env, stored) };
    },
    joined: async (siteId: string, personId: string) => {
      const meta = await (await import('./site-room/site-content')).readSiteMeta(env, siteId);
      if (!meta) return;
      await (
        await import('./email/notifications')
      ).notifySiteJoin(
        env,
        { id: siteId, ownerId: meta.ownerId, name: meta.name, teamId: meta.teamId },
        personId,
      );
    },
    takeTitle: async (siteId: string, title: string) =>
      (await import('./site-room/site-content')).takeSiteTitle(env, siteId, title),
    importCopy: async (siteId: string, copy: unknown) =>
      (await import('./site-room/site-content')).importSiteCopy(env, siteId, copy as never),
    // Everything the site stored goes, and the room hears it as it did (its `/purge`).
    purge: async (siteId: string) => {
      sql.exec('SAVEPOINT purge');
      try {
        sql
          .prepare(`DELETE FROM tabs WHERE id IN (SELECT tab_id FROM site_tabs WHERE site_id = ?)`)
          .run(siteId);
        sql.prepare('DELETE FROM site WHERE id = ?').run(siteId);
        sql.prepare('DELETE FROM outbox WHERE site_id = ?').run(siteId);
        sql.exec('RELEASE purge');
      } catch (err) {
        sql.exec('ROLLBACK TO purge');
        sql.exec('RELEASE purge');
        throw err;
      }
      const room = roomOf(id);
      if (room) {
        const res = await room.fetch('https://room/purge', { method: 'POST' });
        if (!res.ok) throw new Error(`status ${res.status}`);
      }
    },
    revokeCodes: async () => 0,
    // A room that never heard where the item stands refuses no grant (Work Tracker 1323).
    takeGrantStanding: async () => null,
  }));
}

// A share link the index would grant through, for a test (as the index's createShareLink was called).
export function testShareLink(
  db: SqliteD1,
  siteId: string,
  code: string,
  role: AccessLevel,
  _expiry: string = 'never',
  tabId: string | null = null,
): void {
  db.sql
    .prepare(
      'INSERT INTO test_share_links (code, site_id, role, level, tab_id, created_at) VALUES (?, ?, ?, ?, ?, 1)',
    )
    .run(code, siteId, role, role, tabId);
}

// A copy as the index makes one (its `copy-to` call, routes/internal-items.ts), then opened by its new owner, as
// copySite did in one step: the source's content into the new site, which starts as `owner`'s, named `name`.
export async function testCopySite(
  env: SiteEnv,
  sourceId: string,
  newId: string,
  owner: string,
  name: string,
  onlyTabId: string | null = null,
  copierId: string | null = null,
): Promise<import('./types').SiteDTO | null> {
  const content = await import('./site-room/site-content');
  const copy = await content.exportSiteCopy(env, sourceId, onlyTabId, copierId);
  if (!copy) return null;
  await content.importSiteCopy(env, newId, copy);
  const now = Date.now();
  await content.initSite(env, newId, {
    name,
    ownerId: owner,
    teamId: null,
    source: null,
    opensIn: null,
    tabKind: null,
    savedAt: now,
    createdAt: now,
  });
  return (await import('./db/sites')).getSite(env, newId);
}
