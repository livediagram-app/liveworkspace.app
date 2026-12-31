import { describeTabSave } from '@liveworkspace/api-core/testing/tab-save-suite';
import { tabSaveKit } from '@liveworkspace/api-core/testing/tab-save-kit';
import { CHANGESET_MERGE_WINDOW_MS, tabSaveChangesHeader } from '@livedocuments/api-schema';
import { elementFingerprint, type Tab } from '@livedocuments/document';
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

describeTabSave(kit, {
  mergeWindowMs: CHANGESET_MERGE_WINDOW_MS,
  storeOf: (db) => (db as SqliteD1).env.DOCUMENT_DB,
  malformed: { shape: 'step', label: 5 },
  tokenRefusal:
    'Agents and scripts write tabs with changesets: POST /api/documents/D/tabs/t1/changesets',
  visitor: { owner: 'user_v', accountUserId: 'user_v', verifiedUserId: 'user_v' },
  workbenches: true,
  targetNames: true,
  images: true,
  components: false,
  elementComments: true,
  pages: {
    changes: (before, after) => tabSaveChangesHeader(before as Tab, after as Tab),
    page: (id) => ({ id, orientation: 'landscape', kind: 'slide' }),
    articles: true,
  },
});
