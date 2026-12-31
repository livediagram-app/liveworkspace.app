import {
  itemSqliteD1,
  purgeTestItem,
  testIndexClient,
  testLevelLink,
  type ItemSqliteBinding,
  type ItemSqliteD1,
} from '@liveworkspace/api-core/testing/item-sqlite-d1';
import { DatabaseSync } from 'node:sqlite';
import { type ItemSql } from '@liveworkspace/index-app';
import { migratePlanSchema } from './plan-room/plan-schema';
import {
  nodeItemSql,
  testItemGrant,
  testRequestGrant as requestTestGrant,
  testRoomNamespace,
  type TestGrantCaller,
} from '@liveworkspace/index-app/testing';
import type { AccessLevel } from '@liveplanner/api-schema';
import type { GrantCaller, GrantOutcome, PlanGrant } from './index-service';
import type { IndexClient, ShareAccess } from '@liveworkspace/index-client';
import type { Env, PlanEnv } from './types';

// The plans' storage for tests (docs/specs/015-api/api.md "Storage"): each plan's own SQLite is its Durable
// Object's in production; here every plan's tables sit in one in-memory node:sqlite database behind `env.PLAN_DB`,
// so a test arranges and asserts on them through one handle, and a handler runs as it does inside a plan's object.
// Foreign keys are on, as in a Durable Object. `env.PLAN_ROOM` answers the plan RPCs (plan-client.ts) from those
// same tables, and hands `fetch` (the room's relays) to the PLAN_ROOM the test passed, if any. `flush` drains what
// the plans owe the index (plan-outbox.ts) now.
//
// Not a `.test.ts` file, so vitest doesn't collect it as a suite.

// A Durable Object's SQLite refuses a statement with more than 100 bound parameters, where node:sqlite allows 32,766;
// the plans' storage here refuses one too, so a query that passes its tests cannot fail in production.
export const PLAN_SQL_BOUND_PARAMETERS_MAX = 100;

function withBoundParameterCap(inner: ItemSql): ItemSql {
  return {
    exec: (query, ...bindings) => {
      if (bindings.length > PLAN_SQL_BOUND_PARAMETERS_MAX) {
        throw new Error('too many SQL variables: SQLITE_ERROR');
      }
      return inner.exec(query, ...bindings);
    },
  };
}

export { TEST_GRANT_HOOK } from '@liveworkspace/api-core/testing/item-sqlite-d1';

export type SqliteD1 = ItemSqliteD1<PlanEnv>;

export const sqliteD1 = (base: Partial<Env> = {}): SqliteD1 => itemSqliteD1(STORAGE, base);

const STORAGE: ItemSqliteBinding<PlanEnv> = {
  store: 'plan',
  linkColumn: 'project_id',
  rowColumns: ['opens_in', 'tab_kind', 'template_family'],
  oldColumns: true,
  links: 'level',
  trash: false,
  migrate: migratePlanSchema,
  wrapSql: withBoundParameterCap,
  database: 'PLAN_DB',
  room: 'PLAN_ROOM',
  flush: 'serial',
  drain: async (env, id) => (await import('./plan-room/plan-outbox')).drainOutbox(env, id),
  rooms: testPlanRooms,
  grantFor: testGrantFor,
};

// The index as a test's caller reaches it (index-service.ts `indexFor` and `requestGrant`, mocked with these): its
// grants by `testGrantFor`'s rule, and the folders in `test_folders` (a person's own, and their teams').
export const testIndexFor = (env: unknown, caller: GrantCaller): IndexClient | null =>
  testIndexClient(env, caller, testGrantFor);

export async function testRequestGrant(
  env: Env,
  caller: GrantCaller,
  planId: string,
  share: ShareAccess | null,
): Promise<GrantOutcome> {
  return requestTestGrant(testIndexFor(env, caller), planId, share);
}

// What the index would grant on a plan in a test (test-route-context.ts): the owner and a member of its team
// edit; a live `test_share_links` code grants its level, on its tab. A create (no started plan yet) is the
// caller's own. Null for anything else.
function testGrantFor(sql: DatabaseSync, itemId: string, who: TestGrantCaller): PlanGrant | null {
  return testItemGrant(sql, itemId, who, {
    item: 'plan',
    linkColumn: 'project_id',
    linkLevel: true,
  }) as PlanGrant | null;
}

// The plan RPCs (plan-client.ts) over the shared tables, and the room's `fetch` handed to the test's own
// PLAN_ROOM (a recorder of relays), or answered 404 without one.
function testPlanRooms(
  env: PlanEnv,
  sql: DatabaseSync,
  rooms: DurableObjectNamespace | undefined,
): DurableObjectNamespace {
  // The plan's Community post's link as the room reads it (plan-room.ts communityOf).
  const communityOf = async (planId: string) => {
    const cp = await import('./plan-room/community-post');
    const post = await cp.readCommunityPost(env);
    if (!post) return null;
    const meta = await (await import('./plan-room/plan-content')).readPlanMeta(env, planId);
    return { code: post.shareCode, open: cp.openCommunityCode(env, post, meta) === post.shareCode };
  };
  // The post when `code` is its open link (plan-room.ts openPost).
  const openPost = async (planId: string, code: string) => {
    const post = await communityOf(planId);
    if (!post || post.code !== code || !post.open) return null;
    return (await import('./plan-room/community-post')).readCommunityPost(env);
  };
  return testRoomNamespace(rooms, (id, roomOf) => ({
    // Image fields' grants (plan-room.ts grantedImages and imagesShownOnTab), over the same tables.
    grantedImages: async (planId: string, ids: readonly string[]) =>
      (await import('./plan-room/image-grants')).planGrantedImages(nodeItemSql(sql), planId, ids),
    imagesShownOnTab: async (planId: string, ids: readonly string[], tabScope: string) =>
      (await import('./plan-room/plan-room-doors')).shownToTab(
        env,
        nodeItemSql(sql),
        planId,
        ids,
        tabScope,
      ),
    outline: async (planId: string) =>
      (await import('./plan-room/plan-content')).readPlanOutline(env, planId),
    // Card fields across plans (plan-room.ts crossPlanLinked and cardBriefs), over the same tables.
    cardBriefs: async (planId: string, ids: string[]) =>
      (await import('./plan-room/card-briefs')).cardBriefsById(env, planId, ids),
    crossPlanLinked: async (
      _planId: string,
      from: string,
      adds: import('./plan-room/cross-plan-links').BackLinkChange[],
      removes: import('./plan-room/cross-plan-links').BackLinkChange[],
    ) => (await import('./plan-room/cross-plan-links')).recordBackLinks(env, from, adds, removes),
    route: async (planId: string, request: Request, identity: unknown) =>
      (await import('./plan-room/plan-route')).answerPlanRequest(
        env,
        request,
        identity as never,
        () => {},
        await communityOf(planId),
      ),
    exportImage: async (
      planId: string,
      query: { tabId: string | null; code: string | null; ifVersion: number | null },
    ) => {
      const outline = await (await import('./plan-room/plan-content')).readPlanOutline(env, planId);
      if (!outline.meta) return { status: 'not_found' };
      // A Community post's link draws only while the post is open (plan-room.ts exportImage).
      const post = query.code ? await communityOf(planId) : null;
      const onPost = post !== null && post.code === query.code;
      if (onPost && !post.open) return { status: 'not_found' };
      const version = outline.savedAt;
      if (query.ifVersion === version) return { status: 'unchanged', version };
      if (
        query.tabId !== null &&
        !(await (await import('./db/tabs')).planHasTab(env, planId, query.tabId))
      ) {
        return { status: 'not_found' };
      }
      const svg = await (
        await import('./thumbnail')
      ).drawPlan(
        env,
        { id: planId, name: outline.meta.name, itemTypes: outline.itemTypes },
        query.tabId,
        { community: onPost },
      );
      return svg === null
        ? { status: 'empty', version }
        : { status: 'ok', body: svg, contentType: 'image/svg+xml; charset=utf-8', version };
    },
    // The Drive file's two halves (plan-room.ts exportFile and importFile).
    exportFile: async (planId: string, query: { ifVersion: number | null }) =>
      (await import('./plan-room/project-file')).exportProjectFile(env, planId, query.ifVersion),
    importFile: async (planId: string, file: unknown) =>
      (await import('./plan-room/project-file')).importProjectFile(env, planId, file as never),
    // The data export's two formats (plan-room.ts exportTables and exportComments).
    exportTables: async (planId: string) =>
      (await import('./plan-room/plan-export')).exportPlanTables(env, planId),
    exportComments: async (planId: string) =>
      (await import('./plan-room/plan-export')).exportPlanComments(env, planId),
    // A chart in another app reading a Sheet (plan-room.ts listSheets and readSheetRange), its watch kept on the test
    // database as the room keeps it in its own.
    listSheets: async (planId: string) =>
      (await import('./plan-room/sheet-source')).listPlanSheets(env, planId),
    readSheetRange: async (
      planId: string,
      ask: import('@liveworkspace/index-client').SheetRangeAsk,
      watcher: string | null,
    ) => {
      const result = await (
        await import('./plan-room/sheet-source')
      ).readPlanSheetRange(env, planId, ask);
      if (result.status === 'ok' && watcher) {
        const { SheetWatches } = await import('./plan-room/sheet-watchers');
        new SheetWatches(nodeItemSql(sql), () => null).watch(planId, ask.sheetId, watcher);
      }
      return result;
    },
    // A chart or table counting the plan's cards (plan-room.ts planDataList and planData), its watch kept likewise.
    planDataList: async (planId: string) =>
      (await import('./plan-room/plan-data-source')).listPlanData(env, planId),
    planData: async (
      planId: string,
      ask: import('@liveworkspace/index-client').PlanDataAsk,
      watcher: string | null,
    ) => {
      const result = await (
        await import('./plan-room/plan-data-source')
      ).readPlanData(env, planId, ask);
      if (result.status === 'ok' && watcher) {
        const { SheetWatches } = await import('./plan-room/sheet-watchers');
        new SheetWatches(nodeItemSql(sql), () => null).watch(planId, 'cards', watcher);
      }
      return result;
    },
    // A shape following a Sheet row or a Board card (plan-room.ts planRecords), its watch kept likewise.
    planRecords: async (
      planId: string,
      ask: import('@liveworkspace/index-client').PlanRecordsAsk,
      watcher: string | null,
    ) => {
      const result = await (
        await import('./plan-room/plan-records-source')
      ).readPlanRecords(env, planId, ask);
      if (result.status === 'ok' && watcher) {
        const { SheetWatches } = await import('./plan-room/sheet-watchers');
        new SheetWatches(nodeItemSql(sql), () => null).watch(
          planId,
          ask.kind === 'rows' ? ask.sheetId : 'cards',
          watcher,
        );
      }
      return result;
    },
    hasTab: async (planId: string, tabId: string) =>
      (await import('./db/tabs')).planHasTab(env, planId, tabId),
    item: async (planId: string, itemId: string) =>
      (await import('./db/items')).readItem(env, planId, itemId),
    exportCopy: async (
      planId: string,
      onlyTabId: string | null,
      copier: { by: string | null; code: string | null } | null,
      copyId: string | null = null,
    ) => {
      const post = copier?.code ? await communityOf(planId) : null;
      const community = post !== null && post.open && post.code === copier?.code;
      const content = await import('./plan-room/plan-content');
      const authorsFor = await content.copyAuthorsFor(env, planId, copier);
      const copy = await content.exportPlanCopy(env, planId, onlyTabId, authorsFor, community);
      if (copy && copyId !== null) {
        // As the room's door notes them (plan-room-doors.ts exportCopy).
        const claims = await import('./plan-room/copy-image-claims');
        const ids = onlyTabId === null ? null : copy.items.map((row) => String(row.id));
        const images = await claims.copiedPlacedImages(env, planId, ids);
        await claims.noteCopyClaim(env, planId, copyId, images, Date.now());
      }
      return copy ? { copy, community } : null;
    },
    community: (planId: string) => communityOf(planId),
    communityPostTitle: async (planId: string, code: string) =>
      (await openPost(planId, code))?.title ?? null,
    communityListing: async (planId: string, code: string) => {
      const stored = await openPost(planId, code);
      if (!stored) return null;
      const cp = await import('./plan-room/community-post');
      return { postId: stored.postId, author: await cp.communityPostAuthor(env, stored) };
    },
    joined: async (planId: string, personId: string) => {
      const meta = await (await import('./plan-room/plan-content')).readPlanMeta(env, planId);
      if (!meta) return;
      await (
        await import('./email/notifications')
      ).notifyProjectJoin(
        env,
        { id: planId, ownerId: meta.ownerId, name: meta.name, teamId: meta.teamId },
        personId,
      );
    },
    takeTitle: async (planId: string, title: string) =>
      (await import('./plan-room/plan-content')).takePlanTitle(env, planId, title),
    importCopy: async (planId: string, copy: unknown) =>
      (await import('./plan-room/plan-content')).importPlanCopy(env, planId, copy as never),
    // Everything the plan stored goes, and the room hears it as it did (its `/purge`).
    purge: (planId: string) => purgeTestItem(sql, 'plan', planId, roomOf(id)),

    revokeCodes: async () => 0,
    // A room that never heard where the item stands refuses no grant (Work Tracker 1323).
    takeGrantStanding: async () => null,
    // A card's comment threads across plans (plan-room/card-thread-store.ts), against the shared tables.
    threadsFor: async (planId: string, ids: string[], via: string) =>
      (await import('./plan-room/card-thread-store')).threadsForVia(env, planId, ids, via),
    // Its relays are awaited before it answers, so a test sees every plan told.
    threadWrite: async (planId: string, threadId: string, op: never, via: string) => {
      const relays: Promise<unknown>[] = [];
      const result = await (
        await import('./plan-room/card-thread-store')
      ).writeThread(env, planId, threadId, op, via, (p) => void relays.push(p));
      await Promise.all(relays);
      return result;
    },
    // A calendar feed link's fetch (plan-room.ts calendarFeed).
    calendarFeed: async (planId: string, call: never) =>
      (await import('./calendar/feed-room')).answerFeedCall(env, planId, call),
    threadsRelayed: async (planId: string, relay: never) =>
      (await import('./plan-room/card-thread-store')).threadsRelayed(env, planId, relay),
  }));
}

// A share link the index would grant through, for a test (as the index's createShareLink was called).
export function testShareLink(
  db: SqliteD1,
  projectId: string,
  code: string,
  role: AccessLevel,
  _expiry: string = 'never',
  tabId: string | null = null,
): void {
  testLevelLink(db.sql, 'project_id', projectId, code, role, tabId);
}

// A copy as the index makes one (its `copy-to` call, routes/internal-items.ts), then opened by its new owner, as
// copyProject did in one step: the source's content into the new plan, which starts as `owner`'s, named `name`.
export async function testCopyPlan(
  env: PlanEnv,
  sourceId: string,
  newId: string,
  owner: string,
  name: string,
  onlyTabId: string | null = null,
  redactAuthorsFor: string | null = null,
): Promise<import('./types').ProjectDTO | null> {
  const content = await import('./plan-room/plan-content');
  const copy = await content.exportPlanCopy(env, sourceId, onlyTabId, redactAuthorsFor);
  if (!copy) return null;
  await content.importPlanCopy(env, newId, copy);
  const now = Date.now();
  await content.initPlan(env, newId, {
    name,
    ownerId: owner,
    teamId: null,
    source: null,
    opensIn: null,
    tabKind: null,
    templateFamily: null,
    savedAt: now,
    createdAt: now,
  });
  return (await import('./db/projects')).getProject(env, newId);
}
