import { describeTabSave } from '@liveworkspace/api-core/testing/tab-save-suite';
import { tabSaveKit } from '@liveworkspace/api-core/testing/tab-save-kit';
import { describe, expect, it, vi } from 'vitest';
import { CHANGESET_MERGE_WINDOW_MS, tabSaveChangesHeader } from '@liveknowledge/api-schema';
import { elementFingerprint, type Tab } from '@liveknowledge/document';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

const kit = tabSaveKit({
  item: 'document',
  handleItems: handleDocuments,
  makeTestRouteContext,
  sqliteD1,
  shape: 'square',
  elementFingerprint,
});
const { box, call, stored } = kit;

describeTabSave(kit, {
  mergeWindowMs: CHANGESET_MERGE_WINDOW_MS,
  storeOf: (db) => (db as SqliteD1).env.DOCUMENT_DB,
  malformed: { shape: 'step', label: 5 },
  tokenRefusal:
    'Agents and scripts write tabs with changesets: POST /api/documents/D/tabs/t1/changesets',
  visitor: { owner: 'user_v', accountUserId: 'user_v', verifiedUserId: 'user_v' },
  workbenches: true,
  targetNames: false,
  images: true,
  components: false,
  elementComments: true,
  pages: {
    changes: (before, after) => tabSaveChangesHeader(before as Tab, after as Tab),
    page: (id) => ({ id, orientation: 'landscape', kind: 'slide' }),
    articles: true,
  },
});

describe('the tab PUT', () => {
  // The page tree is structure too (docs/specs/030-knowledgebase/links-and-embeds.md "Share roles"): a tab-scoped
  // editor's save keeps its page where it is stored, whatever parent the body names or leaves out.
  it("keeps the stored parent through a tab-scoped editor's save", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = sqliteD1();
    const made = await call(db, 'POST', '/api/documents', {
      body: {
        id: 'D',
        name: 'Board',
        tabs: [
          { id: 't1', name: 'Top', elements: [] },
          { id: 't2', name: 'Under top', parent: 't1', elements: [box('a')] },
          { id: 't3', name: 'Other', elements: [] },
        ],
      },
    });
    expect(made.status).toBe(201);
    const parentOf = () =>
      db.sql
        .prepare("SELECT json_extract(data, '$.parent') AS parent FROM tabs WHERE id = 't2'")
        .get();
    expect(parentOf()).toEqual({ parent: 't1' });
    const scopedSave = (body: Record<string, unknown>) =>
      handleDocuments(
        makeTestRouteContext('PUT', '/api/documents/D/tabs/t2', {
          env: db.env,
          owner: 'user_v',
          accountUserId: 'user_v',
          verifiedUserId: 'user_v',
          grant: {
            item: 'D',
            level: 'edit',
            tab: 't2',
            sub: 'user_v',
            team: null,
            exp: 2_000_000_000,
            shareCode: 'code1',
            token: 'g',
          },
          body,
        }),
      );
    // Under another page it cannot see.
    const moved = await scopedSave({
      id: 't2',
      name: 'Under top',
      parent: 't3',
      elements: [box('a'), box('b')],
    });
    expect(moved.status).toBe(200);
    expect(parentOf()).toEqual({ parent: 't1' });
    expect(stored(db, 't2').map((e) => e.id)).toEqual(['a', 'b']);
    // To the top level, by leaving the parent out.
    const lifted = await scopedSave({ id: 't2', name: 'Under top', elements: [box('a')] });
    expect(lifted.status).toBe(200);
    expect(parentOf()).toEqual({ parent: 't1' });
  });
});
