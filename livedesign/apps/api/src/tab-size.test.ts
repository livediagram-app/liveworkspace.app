import { describeTabSize } from '@liveworkspace/api-core/testing/tab-size-suite';
import { MAX_TAB_BYTES, tabDataBytes } from '@livedesign/api-schema';
import { sqliteD1 } from './test-sqlite-d1';
import { seedTabs, getTabRow, swapTabData, upsertTab } from './db/tabs';
import { TabTooLargeError } from './limits';
import { makeTestRouteContext } from './routes/test-route-context';
import { handleDesigns } from './routes/designs';

// The stored tab size cap, at every write of this app's store and routes.
describeTabSize({
  item: 'design',
  MAX_TAB_BYTES,
  tabDataBytes,
  sqliteD1,
  seedTabs,
  getTabRow,
  swapTabData,
  upsertTab,
  TabTooLargeError,
  makeTestRouteContext,
  handleItems: handleDesigns,
  commentStatus: 413,
});
