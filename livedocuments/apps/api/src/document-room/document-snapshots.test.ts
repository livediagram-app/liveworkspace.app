// A document's snapshots (docs/specs/013-workspace/snapshots.md): snapshot, edit, revert gives the snapshot back with
// its tabs' ids, folders and deck; a sixth drops the oldest; only an Editor of the whole document sees them, a token is
// refused; a write from before the revert is fenced.
import { describeSnapshots, SNAPSHOT_OWNER } from '@liveworkspace/api-core/testing/snapshots-suite';
import { expect } from 'vitest';

import { SNAPSHOT_GENERATION_HEADER } from '@liveworkspace/snapshots';
import { getNamedVersion, keepNamedVersion } from '../db/named-versions';
import { deleteTabRow, getTab, upsertTab } from '../db/tabs';

import { makeTestRouteContext } from '../routes/test-route-context';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { DocumentEnv } from '../types';
import { initDocument, readDocumentHead } from './document-content';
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
