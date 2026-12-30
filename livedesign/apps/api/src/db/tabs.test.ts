import { describeTabWrites } from '@liveworkspace/api-core/testing/tab-writes-suite';
import { sqliteD1, testCopyDesign } from '../test-sqlite-d1';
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
  item: 'design',
  sqliteD1,
  testCopyItem: testCopyDesign,
  getTab,
  isTabRevStale,
  normalizeReorderEntry,
  renameTab,
  seedTabs,
  getTabRow,
  swapTabData,
  upsertTab,
  upsertTabAtRev,
});
