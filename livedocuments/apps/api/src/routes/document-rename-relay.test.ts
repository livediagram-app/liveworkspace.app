import { describeRenameRelay } from '@liveworkspace/api-core/testing/rename-relay-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';
import { handleInternalItems } from './internal-items';

// A rename reaches the open room and the index once, whichever door it came through.
describeRenameRelay({
  item: 'document',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDocuments,
  handleInternalItems,
});
