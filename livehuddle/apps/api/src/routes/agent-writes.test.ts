import { describeAgentWrites } from '@liveworkspace/api-core/testing/agent-writes-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

// Agents write changesets, and a person's save keeps them.
describeAgentWrites({
  item: 'document',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDocuments,
  shape: 'signpost',
});
