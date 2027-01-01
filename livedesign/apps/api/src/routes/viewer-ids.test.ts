import {
  describeComponentViewerIds,
  describeViewerIds,
} from '@liveworkspace/api-core/testing/viewer-ids-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { getTab } from '../db';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';
import { putComponent } from '../db/components';
import { exportDesignCopy } from '../design-room/design-content';

const ids = { item: 'design', sqliteD1, makeTestRouteContext, handleItems: handleDesigns, getTab };

describeViewerIds(ids);
describeComponentViewerIds({ ...ids, putComponent, exportItemCopy: exportDesignCopy });
