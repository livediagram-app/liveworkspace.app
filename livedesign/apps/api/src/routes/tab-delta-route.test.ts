import { describeTabDelta } from '@liveworkspace/api-core/testing/tab-delta-suite';
import { diffToElementOps } from '@livedesign/design';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';

// The delta save (docs/specs/006-document/blueprints/delta-saves.md): the suite every product's api runs.
describeTabDelta({
  item: 'design',
  diffToElementOps,
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDesigns,
  otherTabStatus: 404,
  savers: ['edit'],
});
