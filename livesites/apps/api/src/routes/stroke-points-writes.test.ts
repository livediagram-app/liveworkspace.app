import { describeStrokePointWrites } from '@liveworkspace/api-core/testing/stroke-points-suite';
import { parseStrokePoints } from '@livesites/design';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';

// A stroke is stored packed, whichever way it is written.
describeStrokePointWrites({
  item: 'site',
  parseStrokePoints,
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleSites,
});
