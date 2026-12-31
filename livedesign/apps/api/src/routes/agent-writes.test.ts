import { describeAgentWrites } from '@liveworkspace/api-core/testing/agent-writes-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';

// Agents write changesets, and a person's save keeps them.
describeAgentWrites({ item: 'design', sqliteD1, makeTestRouteContext, handleItems: handleDesigns });
