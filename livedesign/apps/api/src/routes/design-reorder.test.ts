import { describeReorder } from '@liveworkspace/api-core/testing/reorder-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';

// The tab reorder route over this app's store.
describeReorder({ item: 'design', sqliteD1, makeTestRouteContext, handleItems: handleDesigns });
