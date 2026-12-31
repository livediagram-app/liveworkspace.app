import { describeTabSave } from '@liveworkspace/api-core/testing/tab-save-suite';
import { OWNER, tabSaveKit } from '@liveworkspace/api-core/testing/tab-save-kit';
import { describe, expect, it, vi } from 'vitest';
import { CHANGESET_MERGE_WINDOW_MS } from '@livehuddle/api-schema';
import { elementFingerprint, type Element } from '@livehuddle/document';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

const kit = tabSaveKit({
  item: 'document',
  handleItems: handleDocuments,
  makeTestRouteContext,
  sqliteD1,
  shape: 'signpost',
  elementFingerprint,
});
const { box, itemWith } = kit;

describeTabSave(kit, {
  mergeWindowMs: CHANGESET_MERGE_WINDOW_MS,
  storeOf: (db) => (db as SqliteD1).env.DOCUMENT_DB,
  malformed: { shape: 'step', label: 5 },
  tokenRefusal:
    'Agents and scripts write tabs with changesets: POST /api/documents/D/tabs/t1/changesets',
  visitor: { owner: 'guest_v' },
  workbenches: false,
  targetNames: false,
  images: true,
  components: false,
  elementComments: true,
  pages: null,
});

describe('the tab PUT', () => {
  // livehuddle has no comments (docs/specs/002-project-scope/not-in-livehuddle.md "Nothing is sent about them"): a
  // save that carries a new comment (an older editor, a crafted body) stores it and tells nobody.
  it('stores a comment a save carries, stamped with its writer', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await itemWith([box('a')]);
    const comment = { id: 'c1', text: 'hi @x', createdAt: 1, authorName: 'A', authorColor: '#000' };
    const res = await handleDocuments(
      makeTestRouteContext('PUT', '/api/documents/D/tabs/t1', {
        env: db.env,
        owner: OWNER,
        accountUserId: OWNER,
        verifiedUserId: OWNER,
        body: {
          id: 't1',
          name: 'Board',
          elements: [
            { ...box('a'), commentThread: { resolved: false, comments: [comment] } } as Element,
          ],
        },
        waitUntil: () => {},
      }),
    );
    expect(res.status).toBe(200);
    const stored = JSON.parse(
      db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string,
    ) as {
      elements: { commentThread: { comments: unknown[] } }[];
    };
    expect(stored.elements[0]!.commentThread.comments).toEqual([{ ...comment, authorId: OWNER }]);
  });
});
