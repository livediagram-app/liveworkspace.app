import { describeRenameRelay } from '@liveworkspace/api-core/testing/rename-relay-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';
import { handleInternalItems } from './internal-items';

// A rename reaches the open room and the index once, whichever door it came through.
describeRenameRelay({
  item: 'design',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDesigns,
  handleInternalItems,
});
