import { describeTabSize } from '@liveworkspace/api-core/testing/tab-size-suite';
import { MAX_TAB_BYTES, tabDataBytes } from '@livesites/api-schema';
import { sqliteD1 } from './test-sqlite-d1';
import { seedTabs, getTabRow, swapTabData, upsertTab } from './db/tabs';
import { TabTooLargeError } from './limits';
import { makeTestRouteContext } from './routes/test-route-context';
import { handleSites } from './routes/sites';

// The stored tab size cap, at every write of this app's store and routes.
describeTabSize({
  item: 'site',
  MAX_TAB_BYTES,
  tabDataBytes,
  sqliteD1,
  seedTabs,
  getTabRow,
  swapTabData,
  upsertTab,
  TabTooLargeError,
  makeTestRouteContext,
  handleItems: handleSites,
  commentStatus: 413,
});
