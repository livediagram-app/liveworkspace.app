import { describeTabNameRoute } from '@liveworkspace/api-core/testing/tab-name-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

// The tab rename route, and what the room hears.
describeTabNameRoute({
  item: 'document',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDocuments,
});
