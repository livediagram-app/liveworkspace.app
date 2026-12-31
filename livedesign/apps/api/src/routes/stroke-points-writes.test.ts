import { describeStrokePointWrites } from '@liveworkspace/api-core/testing/stroke-points-suite';
import { parseStrokePoints } from '@livedesign/design';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';

// A stroke is stored packed, whichever way it is written.
describeStrokePointWrites({
  item: 'design',
  parseStrokePoints,
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDesigns,
});
