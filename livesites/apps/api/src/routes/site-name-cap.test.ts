import { describeNameCap } from '@liveworkspace/api-core/testing/name-cap-suite';
import { NAME_MAX_LENGTH } from '@livesites/design';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';

// The name cap at this app's create, rename and copy.
describeNameCap({
  item: 'site',
  NAME_MAX_LENGTH,
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleSites,
});
