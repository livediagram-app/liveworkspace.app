import {
  itemSqliteD1,
  purgeTestItem,
  testIndexClient,
  testLevelLink,
  type ItemSqliteBinding,
  type ItemSqliteD1,
} from '@liveworkspace/api-core/testing/item-sqlite-d1';
import { DatabaseSync } from 'node:sqlite';
import { migrateSiteSchema } from './site-room/site-schema';
import {
  testItemGrant,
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
// links, folders) is scaffolded in TEMP tables. `flush` drains what the sites owe the index and the media
// service (site-outbox.ts), as each site's alarm would.
//
// Not a `.test.ts` file, so vitest doesn't collect it as a suite.

export { TEST_GRANT_HOOK } from '@liveworkspace/api-core/testing/item-sqlite-d1';

export type SqliteD1 = ItemSqliteD1<SiteEnv>;

export const sqliteD1 = (base: Partial<Env> = {}): SqliteD1 => itemSqliteD1(STORAGE, base);

const STORAGE: ItemSqliteBinding<SiteEnv> = {
  store: 'site',
  rowColumns: ['opens_in', 'tab_kind'],
  oldColumns: true,
  links: 'level',
  trash: false,
  migrate: migrateSiteSchema,
  database: 'SITE_DB',
  room: 'SITE_ROOM',
  flush: 'each',
  drain: async (env, id) => (await import('./site-room/site-outbox')).drainOutbox(env, id),
  rooms: testSiteRooms,
  grantFor: testGrantFor,
};

// The index as a test's caller reaches it (index-service.ts `indexFor` and `requestGrant`, mocked with these): its
// grants by `testGrantFor`'s rule, and the folders in `test_folders` (a person's own, and their teams').
export const testIndexFor = (env: unknown, caller: GrantCaller): IndexClient | null =>
  testIndexClient(env, caller, testGrantFor);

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
    purge: (siteId: string) => purgeTestItem(sql, 'site', siteId, roomOf(id)),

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
  testLevelLink(db.sql, 'site_id', siteId, code, role, tabId);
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
