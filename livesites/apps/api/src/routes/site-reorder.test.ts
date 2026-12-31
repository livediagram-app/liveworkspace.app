import { describeReorder } from '@liveworkspace/api-core/testing/reorder-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';

// The tab reorder route over this app's store.
describeReorder({ item: 'site', sqliteD1, makeTestRouteContext, handleItems: handleSites });
