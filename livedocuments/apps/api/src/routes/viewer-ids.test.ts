import { describeViewerIds } from '@liveworkspace/api-core/testing/viewer-ids-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { getTab } from '../db';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

describeViewerIds({
  item: 'document',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDocuments,
  getTab,
});
