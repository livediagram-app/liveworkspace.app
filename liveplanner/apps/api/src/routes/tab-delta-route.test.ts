import { describeTabDelta } from '@liveworkspace/api-core/testing/tab-delta-suite';
import { diffToElementOps } from '@liveplanner/project';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// The delta save (docs/specs/006-document/blueprints/delta-saves.md): the suite every product's api runs.
describeTabDelta({
  item: 'project',
  diffToElementOps,
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleProjects,
  otherTabStatus: 404,
  savers: ['edit'],
});
