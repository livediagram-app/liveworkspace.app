import { describeTabSize } from '@liveworkspace/api-core/testing/tab-size-suite';
import { MAX_TAB_BYTES, tabDataBytes } from '@liveplanner/api-schema';
import { sqliteD1 } from './test-sqlite-d1';
import { seedTabs, getTabRow, swapTabData, upsertTab } from './db/tabs';
import { TabTooLargeError } from './limits';
import { makeTestRouteContext } from './routes/test-route-context';
import { handleProjects } from './routes/projects';

// The stored tab size cap, at every write of this app's store and routes.
describeTabSize({
  item: 'project',
  store: 'plan',
  MAX_TAB_BYTES,
  tabDataBytes,
  sqliteD1,
  seedTabs,
  getTabRow,
  swapTabData,
  upsertTab,
  TabTooLargeError,
  makeTestRouteContext,
  handleItems: handleProjects,
  // A Sheet's cell: canvas elements take no comment (docs/specs/026-plan/plan-mode.md).
  commentElement: { type: 'shape', shape: 'plan-sheet' },
  commentAt: { cell: 'row004:colb01' },
  commentStatus: 413,
});
