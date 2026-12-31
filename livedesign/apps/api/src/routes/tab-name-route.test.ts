import { describeTabNameRoute } from '@liveworkspace/api-core/testing/tab-name-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';

// The tab rename route, and what the room hears.
describeTabNameRoute({
  item: 'design',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDesigns,
});
