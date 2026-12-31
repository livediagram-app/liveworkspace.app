import { describeNameCap } from '@liveworkspace/api-core/testing/name-cap-suite';
import { NAME_MAX_LENGTH } from '@livedesign/design';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';

// The name cap at this app's create, rename and copy.
describeNameCap({
  item: 'design',
  NAME_MAX_LENGTH,
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDesigns,
});
