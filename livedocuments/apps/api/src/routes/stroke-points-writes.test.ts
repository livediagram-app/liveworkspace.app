import { describeStrokePointWrites } from '@liveworkspace/api-core/testing/stroke-points-suite';
import { parseStrokePoints } from '@livedocuments/document';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

// A stroke is stored packed, whichever way it is written.
describeStrokePointWrites({
  item: 'document',
  parseStrokePoints,
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDocuments,
});
