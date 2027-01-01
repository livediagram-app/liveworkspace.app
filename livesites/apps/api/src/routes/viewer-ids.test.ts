import {
  describeComponentViewerIds,
  describeViewerIds,
} from '@liveworkspace/api-core/testing/viewer-ids-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { getTab } from '../db';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';
import { putComponent } from '../db/components';
import { exportSiteCopy } from '../site-room/site-content';

const ids = { item: 'site', sqliteD1, makeTestRouteContext, handleItems: handleSites, getTab };

describeViewerIds(ids);
describeComponentViewerIds({ ...ids, putComponent, exportItemCopy: exportSiteCopy });
