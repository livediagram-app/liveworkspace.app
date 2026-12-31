import { describeTabSave } from '@liveworkspace/api-core/testing/tab-save-suite';
import { tabSaveKit } from '@liveworkspace/api-core/testing/tab-save-kit';
import { CHANGESET_MERGE_WINDOW_MS, tabSaveChangesHeader } from '@livedesign/api-schema';
import { elementFingerprint, type Tab } from '@livedesign/design';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';

const kit = tabSaveKit({
  item: 'design',
  handleItems: handleDesigns,
  makeTestRouteContext,
  sqliteD1,
  shape: 'square',
  elementFingerprint,
});

describeTabSave(kit, {
  mergeWindowMs: CHANGESET_MERGE_WINDOW_MS,
  storeOf: (db) => (db as SqliteD1).env.DESIGN_DB,
  malformed: { shape: 'step', label: 5 },
  tokenRefusal:
    'Agents and scripts write tabs with changesets: POST /api/designs/D/tabs/t1/changesets',
  visitor: { owner: 'user_v', accountUserId: 'user_v', verifiedUserId: 'user_v' },
  workbenches: true,
  targetNames: true,
  images: true,
  components: true,
  elementComments: true,
  pages: {
    changes: (before, after) => tabSaveChangesHeader(before as Tab, after as Tab),
    page: (id) => ({ id, orientation: 'landscape' }),
    articles: false,
  },
});
