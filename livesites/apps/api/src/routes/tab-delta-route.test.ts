import { describeTabDelta } from '@liveworkspace/api-core/testing/tab-delta-suite';
import { diffToElementOps } from '@livesites/design';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';

// The delta save (docs/specs/006-document/blueprints/delta-saves.md): the suite every product's api runs.
describeTabDelta({
  item: 'site',
  diffToElementOps,
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleSites,
  otherTabStatus: 404,
  savers: ['edit'],
});
