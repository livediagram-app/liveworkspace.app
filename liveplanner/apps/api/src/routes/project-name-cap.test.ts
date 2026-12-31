import { describeNameCap } from '@liveworkspace/api-core/testing/name-cap-suite';
import { NAME_MAX_LENGTH } from '@liveplanner/project';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// The name cap at this app's create, rename and copy.
describeNameCap({
  item: 'project',
  store: 'plan',
  NAME_MAX_LENGTH,
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleProjects,
});
