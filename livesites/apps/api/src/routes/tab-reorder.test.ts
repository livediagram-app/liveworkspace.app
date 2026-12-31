import { describeTabReorder } from '@liveworkspace/api-core/testing/tab-reorder-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';

// Who may reorder the tabs, and what the room hears.
describeTabReorder({ item: 'site', sqliteD1, makeTestRouteContext, handleItems: handleSites });
