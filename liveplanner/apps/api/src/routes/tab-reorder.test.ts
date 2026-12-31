import { describeTabReorder } from '@liveworkspace/api-core/testing/tab-reorder-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// Who may reorder the tabs, and what the room hears.
describeTabReorder({
  item: 'project',
  store: 'plan',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleProjects,
});
