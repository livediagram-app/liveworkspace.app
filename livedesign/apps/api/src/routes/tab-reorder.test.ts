import { describeTabReorder } from '@liveworkspace/api-core/testing/tab-reorder-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';

// Who may reorder the tabs, and what the room hears.
describeTabReorder({ item: 'design', sqliteD1, makeTestRouteContext, handleItems: handleDesigns });
