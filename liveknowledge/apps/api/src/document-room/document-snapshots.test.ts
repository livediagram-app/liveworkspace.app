// A document's snapshots (docs/specs/013-workspace/snapshots.md): snapshot, edit, revert gives the snapshot back with
// its tabs' ids, folders and deck; a sixth drops the oldest; only an Editor of the whole document sees them, a token is
// refused; a write from before the revert is fenced.
import {
  describeSnapshots,
  SNAPSHOT_OWNER,
  snapshotKit,
} from '@liveworkspace/api-core/testing/snapshots-suite';
import { describe, expect, it } from 'vitest';
import type { ShapeElement } from '@liveknowledge/document';
import { SNAPSHOT_GENERATION_HEADER } from '@liveworkspace/snapshots';
import { getNamedVersion, keepNamedVersion } from '../db/named-versions';
import { deleteTabRow, getTab, upsertTab } from '../db/tabs';

import { makeTestRouteContext } from '../routes/test-route-context';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { DocumentEnv } from '../types';
import { awaitingApproval, pageApprovalsAgain } from '../knowledge/page-approvals';
import {
  exportDocumentCopy,
  importDocumentCopy,
  initDocument,
  readDocumentHead,
} from './document-content';
import { exportDocumentFile } from './document-file';
import { serveDocumentSnapshots } from './document-snapshots';

const snapshots = {
  item: 'document',
  sqliteD1,
  makeTestRouteContext,
  serveSnapshots: serveDocumentSnapshots,
  startItem: async (_db: SqliteD1, env: object) => {
    await initDocument(env as DocumentEnv, 'A', {
      name: 'Plan',
      ownerId: SNAPSHOT_OWNER,
      teamId: null,
      source: null,
      savedAt: 1,
      createdAt: 1,
      presentation: null,
    });
  },
  upsertTab,
  shape: 'square',
};

describeSnapshots({
  ...snapshots,
  getTab,
  deleteTabRow,
  beside: {
    put: (db) =>
      db.sql.prepare("UPDATE document SET presentation = '{\"decks\":[]}' WHERE id = 'A'").run(),
    change: (db) => db.sql.prepare("UPDATE document SET presentation = NULL WHERE id = 'A'").run(),
    check: async (_db, env) =>
      expect((await readDocumentHead(env as DocumentEnv, 'A')).presentation).toBe('{"decks":[]}'),
  },
  charts: true,
  connectedTabs: true,
  namedVersions: { keep: keepNamedVersion, read: getNamedVersion },
  generationHeader: SNAPSHOT_GENERATION_HEADER,
  write: ['PUT', '/tabs/t1'],
});

const { arrange, box: anyBox } = snapshotKit(snapshots);
const box = (id: string) => anyBox(id) as unknown as ShapeElement;

describe('document snapshots', () => {
  // Work Tracker 1455: the Drive export keeps a page's unpublished draft (it goes only to the owner's own Drive, and a
  // snapshot is the same file, so a revert gives the draft back); a copy, shared with others, strips it.
  it("keeps a page's draft in the Drive export and a snapshot revert, and strips it from a copy", async () => {
    const { db, env, send } = await arrange();
    const para = (text: string) => ({
      blocks: [{ id: 'p1', type: 'paragraph', runs: [{ text }] }],
    });
    const page = {
      id: 't1',
      name: 'One',
      elements: [],
      articles: { main: para('Saved words'), draft: para('Unpublished words') },
      draft: { by: 'Priya', at: 1 },
    } as never;
    await upsertTab(env, 'A', page, 0);
    const storedT1 = () =>
      (db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get() as { data: string }).data;

    const exported = await exportDocumentFile(env, 'A', null);
    expect(exported.status).toBe('ok');
    const text = (exported as { body: string }).body;
    expect(text).toContain('Unpublished words');
    expect(text).toContain('Priya');

    const copy = await exportDocumentCopy(env, 'A', null, null);
    expect(JSON.stringify(copy)).not.toContain('Unpublished words');

    const taken = await send('POST', '/snapshots', { body: { name: 'With draft' } });
    const { snapshot } = await taken.json<{ snapshot: { id: string } }>();
    await upsertTab(
      env,
      'A',
      { id: 't1', name: 'One', elements: [], articles: { main: para('Edited') } } as never,
      0,
    );
    expect(storedT1()).not.toContain('Unpublished words');

    const res = await send('POST', `/snapshots/${snapshot.id}/revert`);
    expect(res.status).toBe(200);
    expect(storedT1()).toContain('Unpublished words');
    expect(storedT1()).toContain('Saved words');
  });

  // docs/specs/030-knowledgebase/approval.md "The field": the rows Home's Waiting for Your Approval reads follow the
  // fields the reverted, or copied, pages carry.
  it('makes the pages waiting for approval again, on a revert and in a copy', async () => {
    const { env, send } = await arrange();
    const approval = (state: string) => ({ state, requestedBy: 'user_bo', requestedAt: 5 });
    const page = (id: string, state?: string) =>
      ({
        id,
        name: id,
        elements: [box(id)],
        ...(state ? { knowledge: { approval: approval(state) } } : {}),
      }) as never;
    const waiting = async (id: string) =>
      (await awaitingApproval(env, id, SNAPSHOT_OWNER)).map((row) => row.tab);
    await upsertTab(env, 'A', page('t1', 'pending'), 0);
    const taken = await send('POST', '/snapshots', { body: { name: 'Asked' } });
    const { snapshot } = await taken.json<{ snapshot: { id: string } }>();
    await upsertTab(env, 'A', page('t1', 'approved'), 0);
    await upsertTab(env, 'A', page('t2', 'pending'), 1);
    await env.DOCUMENT_DB.batch(pageApprovalsAgain(env.DOCUMENT_DB));
    expect(await waiting('A')).toEqual(['t2']);

    expect((await send('POST', `/snapshots/${snapshot.id}/revert`)).status).toBe(200);
    expect(await waiting('A')).toEqual(['t1']);

    const copy = (await exportDocumentCopy(env, 'A', null, null))!;
    await importDocumentCopy(env, 'C', copy);
    expect(await waiting('C')).toEqual([copy.tabs[0]!.id]);
  });
});
