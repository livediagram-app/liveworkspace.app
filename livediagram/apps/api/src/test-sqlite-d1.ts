import {
  itemSqliteD1,
  purgeTestItem,
  testSqlOf,
  type ItemSqliteBinding,
  type ItemSqliteD1,
} from '@liveworkspace/api-core/testing/item-sqlite-d1';
import { DatabaseSync } from 'node:sqlite';
import {
  testFolderPreviews,
  testIndexGrant,
  testItemGrant,
  testRoomNamespace,
  type TestGrantCaller,
} from '@liveworkspace/index-app/testing';
import { IndexError, type IndexClient } from '@liveworkspace/index-client';
import type { AccessLevel } from '@livediagram/api-schema';
import { migrateDocumentSchema } from './document-room/document-schema';
import type { GrantCaller, ItemGrant } from './index-service';
import { testPersonStores } from './test-person-store';
import type { Env, DocumentEnv } from './types';

// The api's storage for tests. A canvas's content (docs/specs/015-api/api.md "Storage") is its own Durable Object in
// production; here every canvas's tables sit in one in-memory SQLite database, behind `env.DOCUMENT_DB`, so a test
// arranges and asserts on them through one handle, and a handler runs as it does inside a canvas's object.
// `env.DOCUMENT_ROOM` answers the canvas RPCs (document-client.ts) from those same tables, and hands `fetch` (the
// room's relays) to the DOCUMENT_ROOM the test passed, if any. `flush` drains what the canvases owe the index and the
// media service (document-outbox.ts), for a test that asserts on those pushes. Each person's stores are in memory.
//
// What the index holds in production (liveworkspace/docs/specs/004-index/one-explorer.md) is test scaffolding here: `test_documents`
// writes a started canvas's own row (what a create writes), `test_share_links` holds the links the index would grant
// through and `test_folders` the folders it would list. `testGrantFor` (below) reads them, as the index's access rule
// does. Not a `.test.ts` file, so vitest doesn't collect it as a suite.

export { TEST_GRANT_HOOK } from '@liveworkspace/api-core/testing/item-sqlite-d1';

export type SqliteD1 = ItemSqliteD1<DocumentEnv>;

export const sqliteD1 = (base: Partial<Env> = {}): SqliteD1 =>
  itemSqliteD1(STORAGE, { PERSON_STORE: testPersonStores(), ...base });

const STORAGE: ItemSqliteBinding<DocumentEnv> = {
  store: 'document',

  oldColumns: false,
  links: 'password',
  trash: true,
  migrate: migrateDocumentSchema,
  database: 'DOCUMENT_DB',
  room: 'DOCUMENT_ROOM',
  flush: 'reentrant',
  drain: async (env, id) => (await import('./document-room/document-outbox')).drainOutbox(env, id),
  rooms: testDocumentRooms,
  grantFor: testGrantFor,
};

// The index as a test's caller reaches it (index-service.ts `indexFor` and `requestGrant`, mocked with these): its
// grants by `testGrantFor`'s rule, a link resolved from `test_share_links`, and the folders in `test_folders` (a
// person's own, and their teams').
export function testIndexFor(env: unknown, caller: GrantCaller): IndexClient | null {
  const sql = testSqlOf(env);
  if (!sql) return null;
  const person = caller.kind === 'delegate' ? caller.personId : null;
  const teams = caller.kind === 'delegate' ? caller.teams : [];
  const client: Partial<IndexClient> = {
    grant: testIndexGrant((itemId, who) => testGrantFor(sql, itemId, who), person, teams),
    // An item the caller reaches (by the same rule as a grant), as the index lists it; 404 otherwise.
    getItem: async (documentId) => {
      const grant = testGrantFor(sql, documentId, { person, teams, code: null, create: false });
      if (!grant) throw new IndexError(404, 'not_found');
      const row = sql
        .prepare('SELECT name, owner_id, team_id, created_at, saved_at FROM document WHERE id = ?')
        .get(documentId) as {
        name: string;
        owner_id: string;
        team_id: string | null;
        created_at: number;
        saved_at: number;
      };
      return {
        item: {
          id: documentId,
          name: row.name,
          ownerId: row.owner_id,
          teamId: row.team_id,
          createdAt: row.created_at,
          updatedAt: row.saved_at,
          trashedAt: null,
        } as unknown as Awaited<ReturnType<IndexClient['getItem']>>['item'],
      };
    },
    folderPreviews: testFolderPreviews(sql, person, teams),
  };
  return client as IndexClient;
}

// What the index would grant on a canvas in a test (test-route-context.ts): the owner and a member of its team
// edit; a live `test_share_links` code grants its level, on its tab. A create (no started canvas yet) is the
// caller's own. Null for anything else.
// A canvas in the Trash: its owner and team are granted, saying so; a link reaches nothing.
function testGrantFor(sql: DatabaseSync, itemId: string, who: TestGrantCaller): ItemGrant | null {
  return testItemGrant(sql, itemId, who, {
    item: 'document',
    linkColumn: 'document_id',
    trashColumn: 'document_id',
    owner: true,
  }) as ItemGrant | null;
}

// A share link the index would grant through, for a test (as the index's createShareLink was called).
export function testShareLink(
  db: SqliteD1,
  documentId: string,
  code: string,
  role: AccessLevel,
  tabId: string | null = null,
  expiresAt: number | null = null,
): void {
  db.sql
    .prepare(
      'INSERT INTO test_share_links (code, document_id, role, tab_id, created_at, expires_at) VALUES (?, ?, ?, ?, 1, ?)',
    )
    .run(code, documentId, role, tabId, expiresAt);
}

// A canvas moved to the Trash, as the index would hold it (testGrantFor).
export function testTrash(db: SqliteD1, documentId: string): void {
  db.sql.prepare('INSERT OR IGNORE INTO test_trash (document_id) VALUES (?)').run(documentId);
}

// A started canvas, as a create writes it: its own row (owner, name, team).
export function testDocument(
  db: SqliteD1,
  id: string,
  ownerId: string,
  opts: { name?: string; teamId?: string | null; savedAt?: number; createdAt?: number } = {},
): void {
  db.sql
    .prepare(
      'INSERT INTO test_documents (id, owner_id, name, team_id, source, saved_at, created_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
    )
    .run(
      id,
      ownerId,
      opts.name ?? 'Untitled',
      opts.teamId ?? null,
      opts.savedAt ?? 1,
      opts.createdAt ?? 1,
    );
}

// The document RPCs (document-client.ts) over the shared tables, and the room's `fetch` handed to the test's own
// DOCUMENT_ROOM (a recorder of relays), or answered 404 without one.
function testDocumentRooms(
  env: DocumentEnv,
  sql: DatabaseSync,
  rooms: DurableObjectNamespace | undefined,
): DurableObjectNamespace {
  // The canvas's Community post's link as the room reads it (document-room.ts communityOf).
  const communityOf = async (documentId: string) => {
    const cp = await import('./document-room/community-post');
    const post = await cp.readCommunityPost(env);
    if (!post) return null;
    const meta = await (
      await import('./document-room/document-content')
    ).readDocumentMeta(env, documentId);
    return { code: post.shareCode, open: cp.openCommunityCode(env, post, meta) === post.shareCode };
  };
  return testRoomNamespace(rooms, (id, roomOf) => ({
    outline: async (documentId: string) =>
      (await import('./document-room/document-content')).readDocumentOutline(env, documentId),
    route: async (_documentId: string, request: Request, identity: unknown) =>
      (await import('./document-room/document-route')).answerDocumentRequest(
        env,
        request,
        identity as never,
        () => {},
      ),
    exportImage: async (
      documentId: string,
      query: {
        tabId: string | null;
        code: string | null;
        appearance: 'light' | 'dark' | null;
        ifVersion: number | null;
      },
    ) => {
      const content = await import('./document-room/document-content');
      const { meta, savedAt } = await content.readDocumentHead(env, documentId);
      if (!meta) return { status: 'not_found' };
      // A Community post's link draws only while the post is open (document-room.ts exportImage).
      const community = query.code === null ? null : await communityOf(documentId);
      const onPost = community !== null && community.code === query.code;
      if (onPost && !community.open) return { status: 'not_found' };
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
        { id: documentId, name: meta.name },
        query.tabId,
        { appearance: query.appearance },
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
    hasTab: async (documentId: string, tabId: string) =>
      (await import('./db/tabs')).documentHasTab(env, documentId, tabId),
    servesImage: async (documentId: string, imageId: string, onlyTabId: string | null) =>
      (await (
        await import('./db/image-refs')
      ).documentPlacesImage(env, documentId, imageId, onlyTabId)) &&
      (await import('./db/image-grants')).documentMayServeImage(env, documentId, imageId),
    retainedImages: async (documentId: string, ids: string[]) =>
      (await import('./db/image-refs')).retainedImages(env, documentId, ids),
    grantOwnImages: async (_documentId: string, ids: string[], personId: string) =>
      (await import('./db/image-grants')).grantOwnImages(env, ids, personId, Date.now()),
    exportCopy: async (
      documentId: string,
      onlyTabId: string | null,
      copier: { by: string | null; code: string | null; level?: string | null } | null,
    ) => {
      const content = await import('./document-room/document-content');
      const meta = await content.readDocumentMeta(env, documentId);
      if (!meta) return null;
      const post = copier?.code ? await communityOf(documentId) : null;
      const community = post !== null && post.open && post.code === copier?.code;
      const by = copier?.by ?? null;
      const copy = await content.exportDocumentCopy(
        env,
        documentId,
        onlyTabId,
        by !== null && by !== meta.ownerId ? by : null,
        community,
        false,
        by === meta.ownerId || copier?.level === 'edit',
      );
      return copy ? { copy, community } : null;
    },
    community: (documentId: string) => communityOf(documentId),
    communityPostTitle: async (documentId: string, code: string) => {
      const post = await communityOf(documentId);
      if (!post || post.code !== code || !post.open) return null;
      return (
        (await (await import('./document-room/community-post')).readCommunityPost(env))?.title ??
        null
      );
    },
    communityListing: async (documentId: string, code: string) => {
      const post = await communityOf(documentId);
      if (!post || post.code !== code || !post.open) return null;
      const cp = await import('./document-room/community-post');
      const stored = await cp.readCommunityPost(env);
      return stored
        ? { postId: stored.postId, author: await cp.communityPostAuthor(env, stored) }
        : null;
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
    notifyAction: async (documentId: string, input: Record<string, unknown>) => {
      const meta = await (
        await import('./document-room/document-content')
      ).readDocumentMeta(env, documentId);
      if (!meta) return false;
      const { actionNotices } = await import('./liveworkspace/action-notices');
      await Promise.all(
        actionNotices(
          env,
          { id: documentId, name: meta.name, ownerId: meta.ownerId, teamId: meta.teamId },
          input as unknown as import('./document-client').ActionNotice,
        ),
      );
      return true;
    },
    notifyMention: async (documentId: string, input: Record<string, unknown>) => {
      const meta = await (
        await import('./document-room/document-content')
      ).readDocumentMeta(env, documentId);
      if (!meta) return false;
      await (
        await import('./email/notifications')
      ).notifyMentioned(env, {
        ...(input as unknown as import('./document-client').MentionNotice),
        document: { id: documentId, name: meta.name },
      });
      return true;
    },
    anonymise: async (documentId: string, personId: string, guestIds: readonly string[] = []) =>
      (await import('./document-room/document-anonymise')).anonymiseDocument(
        env,
        documentId,
        personId,
        guestIds,
      ),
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
    trashed: async () => 0,
  }));
}

// What a copy does to the canvases' tables (the copy RPCs plus the new canvas's start), for tests that assert on the
// copied rows: `exportDocumentCopy` from the source, `importDocumentCopy` and `initDocument` on the new id.
export async function testCopyDocument(
  env: DocumentEnv,
  sourceId: string,
  newId: string,
  owner: string,
  name: string,
  onlyTabId: string | null = null,
  redactForCommunity = false,
): Promise<import('./types').DocumentDTO | null> {
  const content = await import('./document-room/document-content');
  const copy = await content.exportDocumentCopy(env, sourceId, onlyTabId, null, redactForCommunity);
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
