import { describeReorder } from '@liveworkspace/api-core/testing/reorder-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

// The tab reorder route over this app's store.
describeReorder({ item: 'document', sqliteD1, makeTestRouteContext, handleItems: handleDocuments });
