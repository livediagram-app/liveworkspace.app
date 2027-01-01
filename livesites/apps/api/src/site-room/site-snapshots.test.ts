// A site's snapshots (docs/specs/013-workspace/snapshots.md): snapshot, edit, revert gives the snapshot back with
// its tabs' ids, folders and components; a sixth drops the oldest; only an Editor of the whole site sees them, a token is
// refused; a write from before the revert is fenced.
import { describeSnapshots, SNAPSHOT_OWNER } from '@liveworkspace/api-core/testing/snapshots-suite';
import { expect } from 'vitest';

import { SNAPSHOT_GENERATION_HEADER } from '@liveworkspace/snapshots';
import { deleteTabRow, getTab, upsertTab } from '../db/tabs';

import { makeTestRouteContext } from '../routes/test-route-context';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { SiteEnv } from '../types';
import { putComponent, readComponents } from '../db/components';
import { initSite } from './site-content';
import { serveSiteSnapshots } from './site-snapshots';

const main = (id: string) => ({ id, name: id, width: 10, height: 10, elements: [], updatedAt: 1 });

const snapshots = {
  item: 'site',
  sqliteD1,
  makeTestRouteContext,
  serveSnapshots: serveSiteSnapshots,
  startItem: async (_db: SqliteD1, env: object) => {
    await initSite(env as SiteEnv, 'A', {
      name: 'Plan',
      ownerId: SNAPSHOT_OWNER,
      teamId: null,
      source: null,
      opensIn: null,
      tabKind: null,
      savedAt: 1,
      createdAt: 1,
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
    put: (_db, env) => putComponent(env as SiteEnv, main('c1')),
    change: async (db, env) => {
      db.sql.prepare("DELETE FROM components WHERE id = 'c1'").run();
      await putComponent(env as SiteEnv, main('c2'));
    },
    check: async (_db, env) =>
      expect((await readComponents(env as SiteEnv)).map((c) => c.id)).toEqual(['c1']),
  },
  charts: true,
  connectedTabs: true,
  namedVersions: null,
  generationHeader: SNAPSHOT_GENERATION_HEADER,
  write: ['PUT', '/tabs/t1'],
});
