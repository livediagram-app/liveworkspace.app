import { describeTabWrites } from '@liveworkspace/api-core/testing/tab-writes-suite';
import { sqliteD1, testCopyPlan } from '../test-sqlite-d1';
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
  item: 'project',
  store: 'plan',
  sqliteD1,
  testCopyItem: testCopyPlan,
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
