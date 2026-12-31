import { describeTabWrites } from '@liveworkspace/api-core/testing/tab-writes-suite';
import { sqliteD1, testCopyDocument } from '../test-sqlite-d1';
import {
  getTab,
  isTabRevStale,
  normalizeReorderEntry,
  renameTab,
  seedTabs,
  getTabRow,
  swapTabData,
  upsertTab,
  upsertTabAtRev,
} from './tabs';

// The tab store: order, folders and revisions, over every migration.
describeTabWrites({
  item: 'document',
  sqliteD1,
  testCopyItem: testCopyDocument,
  getTab,
  isTabRevStale,
  normalizeReorderEntry,
  renameTab,
  seedTabs,
  getTabRow,
  swapTabData,
  upsertTab,
  upsertTabAtRev,
  shape: 'signpost',
});
