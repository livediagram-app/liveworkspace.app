import { describeTabDelta } from '@liveworkspace/api-core/testing/tab-delta-suite';
import { diffToElementOps } from '@liveknowledge/document';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

// The delta save (docs/specs/006-document/blueprints/delta-saves.md): the suite every product's api runs.
describeTabDelta({
  item: 'document',
  diffToElementOps,
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDocuments,
  otherTabStatus: 403,
  savers: ['participate', 'edit'],
});
