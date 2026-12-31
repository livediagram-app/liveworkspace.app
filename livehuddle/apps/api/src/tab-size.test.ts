import { describeTabSize } from '@liveworkspace/api-core/testing/tab-size-suite';
import { MAX_TAB_BYTES, tabDataBytes } from '@livehuddle/api-schema';
import { sqliteD1 } from './test-sqlite-d1';
import { seedTabs, getTabRow, swapTabData, upsertTab } from './db/tabs';
import { TabTooLargeError } from './limits';
import { makeTestRouteContext } from './routes/test-route-context';
import { handleDocuments } from './routes/documents';

// The stored tab size cap, at every write of this app's store and routes.
describeTabSize({
  item: 'document',
  MAX_TAB_BYTES,
  tabDataBytes,
  sqliteD1,
  seedTabs,
  getTabRow,
  swapTabData,
  upsertTab,
  TabTooLargeError,
  makeTestRouteContext,
  handleItems: handleDocuments,
  // A text is dropped on read, and comments left this product (docs/specs/002-project-scope/not-in-livehuddle.md
  // "Comments, actions, links and notes").
  textElement: { type: 'shape', shape: 'rug' },
  commentStatus: 410,
});
