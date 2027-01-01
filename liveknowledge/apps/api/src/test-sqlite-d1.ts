import {
  itemSqliteD1,
  purgeTestItem,
  testIndexClient,
  testLevelLink,
  type ItemSqliteBinding,
  type ItemSqliteD1,
} from '@liveworkspace/api-core/testing/item-sqlite-d1';
import { DatabaseSync } from 'node:sqlite';
import { migrateDocumentSchema } from './document-room/document-schema';
import { withKnowledgeIndex } from './knowledge/knowledge-index';
import {
  testItemGrant,
  testRequestGrant as requestTestGrant,
  testRoomNamespace,
  type TestGrantCaller,
} from '@liveworkspace/index-app/testing';
import type { AccessLevel } from '@liveknowledge/api-schema';
import type { GrantCaller, GrantOutcome, DocumentGrant } from './index-service';
import type { IndexClient, ShareAccess } from '@liveworkspace/index-client';
import type { Env, DocumentEnv } from './types';

// The api's storage for tests. A document's content (docs/specs/015-api/api.md "Storage") is its own Durable Object
// in production; here every document's tables sit in one in-memory SQLite database, behind `env.DOCUMENT_DB`, so a
// test arranges and asserts on them through one handle, and a handler runs as it does inside a document's object.
// `env.DOCUMENT_ROOM` answers the document RPCs (document-client.ts) from those same tables, and hands `fetch` (the
// room's relays) to the DOCUMENT_ROOM the test passed, if any. `flush` drains what the documents owe the index and the
// media service (document-outbox.ts), for a test that asserts on those pushes.
//
// Not a `.test.ts` file, so vitest doesn't collect it as a suite.

export { TEST_GRANT_HOOK } from '@liveworkspace/api-core/testing/item-sqlite-d1';

export type SqliteD1 = ItemSqliteD1<DocumentEnv>;

export const sqliteD1 = (base: Partial<Env> = {}): SqliteD1 => itemSqliteD1(STORAGE, base);

const STORAGE: ItemSqliteBinding<DocumentEnv> = {
  store: 'document',

  oldColumns: true,
  links: 'level',
  trash: false,
  migrate: migrateDocumentSchema,
  // The knowledge index is kept in step as the room keeps it (knowledge/knowledge-index.ts).
  wrapHooks: withKnowledgeIndex,
  database: 'DOCUMENT_DB',
  room: 'DOCUMENT_ROOM',
  flush: 'reentrant',
  drain: async (env, id) => (await import('./document-room/document-outbox')).drainOutbox(env, id),
  rooms: testDocumentRooms,
  grantFor: testGrantFor,
};

// The index as a test's caller reaches it (index-service.ts `indexFor` and `requestGrant`, mocked with these): its
// grants by `testGrantFor`'s rule, and the folders in `test_folders` (a person's own, and their teams').
export const testIndexFor = (env: unknown, caller: GrantCaller): IndexClient | null =>
  testIndexClient(env, caller, testGrantFor);

export async function testRequestGrant(
  env: Env,
  caller: GrantCaller,
  documentId: string,
  share: ShareAccess | null,
): Promise<GrantOutcome> {
  return requestTestGrant(testIndexFor(env, caller), documentId, share);
}

// What the index would grant on a document in a test (test-route-context.ts): the owner and a member of its team
// edit; a live `test_share_links` code grants its level, on its tab. A create (no started document yet) is the
// caller's own. Null for anything else.
function testGrantFor(
  sql: DatabaseSync,
  itemId: string,
  who: TestGrantCaller,
): DocumentGrant | null {
  return testItemGrant(sql, itemId, who, {
    item: 'document',
    linkColumn: 'document_id',
    linkLevel: true,
  }) as DocumentGrant | null;
}

// The document RPCs (document-client.ts) over the shared tables, and the room's `fetch` handed to the test's own
// DOCUMENT_ROOM (a recorder of relays), or answered 404 without one.
function testDocumentRooms(
  env: DocumentEnv,
  sql: DatabaseSync,
  rooms: DurableObjectNamespace | undefined,
): DurableObjectNamespace {
  // The document's Community post's link as the room reads it (document-room.ts communityOf).
  const communityOf = async (documentId: string) => {
    const cp = await import('./document-room/community-post');
    const post = await cp.readCommunityPost(env);
    if (!post) return null;
    const meta = await (
      await import('./document-room/document-content')
    ).readDocumentMeta(env, documentId);
    return { code: post.shareCode, open: cp.openCommunityCode(env, post, meta) === post.shareCode };
  };
  // The post when `code` is its open link (document-room.ts openPost).
  const openPost = async (documentId: string, code: string) => {
    const post = await communityOf(documentId);
    if (!post || post.code !== code || !post.open) return null;
    return (await import('./document-room/community-post')).readCommunityPost(env);
  };
  // Each account's Describe to Set Up count (knowledge/setup-draft-count.ts), as its named room's storage keeps it.
  const counts = new Map<string, Map<string, unknown>>();
  const countStorage = (name: string) => {
    const kept = counts.get(name) ?? new Map<string, unknown>();
    counts.set(name, kept);
    return {
      get: async (key: string) => kept.get(key),
      put: async (key: string, value: unknown) => void kept.set(key, value),
      delete: async (key: string) => kept.delete(key),
    } as unknown as DurableObjectStorage;
  };
  return testRoomNamespace(rooms, (id, roomOf) => ({
    spendSetupDraft: async (day: string, cap: number) =>
      (await import('./knowledge/setup-draft-count')).spendSetupDraftIn(
        countStorage(String(id)),
        day,
        cap,
      ),
    outline: async (documentId: string) =>
      (await import('./document-room/document-content')).readDocumentOutline(env, documentId),
    // A public site's address (publishing/site-addresses.ts), as its named room's storage keeps it.
    siteAddress: async (op: never) =>
      (await import('./publishing/site-addresses')).siteAddressIn(countStorage(String(id)), op),
    publishedRead: async (documentId: string, read: never) =>
      (await import('./publishing/published-reads')).readPublished(env, documentId, read),
    route: async (documentId: string, request: Request, identity: unknown) =>
      (await import('./document-room/document-route')).answerDocumentRequest(
        env,
        request,
        identity as never,
        () => {},
        await communityOf(documentId),
      ),
    // The Drive file's two halves (document-room.ts exportFile and importFile).
    exportFile: async (documentId: string, query: { ifVersion: number | null }) =>
      (await import('./document-room/document-file')).exportDocumentFile(
        env,
        documentId,
        query.ifVersion,
      ),
    // The data export's comment threads (document-room.ts exportComments).
    exportComments: async (documentId: string) =>
      (await import('./document-room/document-comments')).exportDocumentComments(env, documentId),
    importFile: async (documentId: string, file: unknown) =>
      (await import('./document-room/document-file')).importDocumentFile(
        env,
        documentId,
        file as never,
      ),
    exportImage: async (
      documentId: string,
      query: { tabId: string | null; ifVersion: number | null; code?: string | null },
    ) => {
      const content = await import('./document-room/document-content');
      const { meta, savedAt } = await content.readDocumentHead(env, documentId);
      if (!meta) return { status: 'not_found' };
      // A Community post's link draws only while the post is open (document-room.ts exportImage).
      const post = query.code ? await communityOf(documentId) : null;
      const onPost = post !== null && post.code === query.code;
      if (onPost && !post.open) return { status: 'not_found' };
      if (query.ifVersion === savedAt) return { status: 'unchanged', version: savedAt };
      if (
        query.tabId !== null &&
        !(await (await import('./db/tabs')).documentHasTab(env, documentId, query.tabId))
      ) {
        return { status: 'not_found' };
      }
      const svg = await (
        await import('./thumbnail')
      ).drawDocument(
        env,
        { id: documentId, name: meta.name, knowledgeStyle: meta.knowledgeStyle },
        query.tabId,
        onPost,
      );
      return svg === null
        ? { status: 'empty', version: savedAt }
        : {
            status: 'ok',
            body: svg,
            contentType: 'image/svg+xml; charset=utf-8',
            version: savedAt,
          };
    },
    hasTab: async (documentId: string, tabId: string) =>
      (await import('./db/tabs')).documentHasTab(env, documentId, tabId),
    servesImage: async (documentId: string, imageId: string, onlyTabId: string | null) =>
      (await (
        await import('./db/image-refs')
      ).documentPlacesImage(env, documentId, imageId, onlyTabId)) &&
      (await import('./db/image-grants')).documentMayServeImage(env, documentId, imageId),
    exportCopy: async (
      documentId: string,
      onlyTabId: string | null,
      copier: { by: string | null; code: string | null } | null,
    ) => {
      const post = copier?.code ? await communityOf(documentId) : null;
      const community = post !== null && post.open && post.code === copier?.code;
      const copy = await (
        await import('./document-room/document-content')
      ).exportDocumentCopyFor(env, documentId, onlyTabId, copier?.by ?? null, community);
      return copy ? { copy, community } : null;
    },
    community: (documentId: string) => communityOf(documentId),
    communityPostTitle: async (documentId: string, code: string) =>
      (await openPost(documentId, code))?.title ?? null,
    communityListing: async (documentId: string, code: string) => {
      const stored = await openPost(documentId, code);
      if (!stored) return null;
      const cp = await import('./document-room/community-post');
      return { postId: stored.postId, author: await cp.communityPostAuthor(env, stored) };
    },
    joined: async (documentId: string, personId: string) => {
      const meta = await (
        await import('./document-room/document-content')
      ).readDocumentMeta(env, documentId);
      if (!meta) return;
      await (
        await import('./email/notifications')
      ).notifyDocumentJoin(
        env,
        { id: documentId, ownerId: meta.ownerId, name: meta.name, teamId: meta.teamId },
        personId,
      );
    },
    takeTitle: async (documentId: string, title: string) =>
      (await import('./document-room/document-content')).takeDocumentTitle(env, documentId, title),
    importCopy: async (documentId: string, copy: unknown) =>
      (await import('./document-room/document-content')).importDocumentCopy(
        env,
        documentId,
        copy as never,
      ),
    // Everything the document stored goes, and the room hears it as it did (its `/purge`).
    purge: (documentId: string) => purgeTestItem(sql, 'document', documentId, roomOf(id)),

    revokeCodes: async () => 0,
    // A room that never heard where the item stands refuses no grant (Work Tracker 1323).
    takeGrantStanding: async () => null,
  }));
}

// A share link the index would grant through, for a test (as the index's createShareLink was called).
export function testShareLink(
  db: SqliteD1,
  documentId: string,
  code: string,
  role: AccessLevel,
  _expiry: string = 'never',
  tabId: string | null = null,
): void {
  testLevelLink(db.sql, 'document_id', documentId, code, role, tabId);
}

// A copy as the index makes one (its `copy-to` call, routes/internal-items.ts), then opened by its new owner, as
// copyDocument did in one step: the source's content into the new document, which starts as `owner`'s, named `name`.
export async function testCopyDocument(
  env: DocumentEnv,
  sourceId: string,
  newId: string,
  owner: string,
  name: string,
  onlyTabId: string | null = null,
  redactAuthorsFor: string | null = null,
): Promise<import('./types').DocumentDTO | null> {
  const content = await import('./document-room/document-content');
  const copy = await content.exportDocumentCopy(env, sourceId, onlyTabId, redactAuthorsFor);
  if (!copy) return null;
  await content.importDocumentCopy(env, newId, copy);
  const now = Date.now();
  await content.initDocument(env, newId, {
    name,
    ownerId: owner,
    teamId: null,
    source: null,
    savedAt: now,
    createdAt: now,
  });
  return (await import('./db/documents')).getDocument(env, newId);
}
