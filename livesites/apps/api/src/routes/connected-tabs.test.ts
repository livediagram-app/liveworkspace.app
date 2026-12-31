import { describeConnectedTabs } from '@liveworkspace/api-core/testing/connected-tabs-suite';
import { vi } from 'vitest';
import { sqliteD1 } from '../test-sqlite-d1';
import { deleteTabRow } from '../db/tabs';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';
import {
  addConnectedDesignTab,
  connectedTabArrival,
  removeConnectedDesignTab,
} from '../site-room/connected-tab';
import { exportSiteCopy, importSiteCopy } from '../site-room/site-content';
import { exportSiteFile, readSiteFile } from '../site-room/site-file';
import { redactSiteForCommunity, redactSiteForScope } from '../redact-site';
import { opForScope } from '../room-scope';
import { drainOutbox } from '../site-room/site-outbox';

const told = { confirm: vi.fn(), remove: vi.fn() };
vi.mock('../index-service', async (original) => ({
  ...(await original<typeof import('../index-service')>()),
  indexAppClient: () => ({
    confirmConnection: async (...args: unknown[]) => void told.confirm(...args),
    removeConnection: async (...args: unknown[]) => void told.remove(...args),
  }),
}));

describeConnectedTabs({
  item: 'site',
  sqliteD1,
  deleteTabRow,
  makeTestRouteContext,
  handleItems: handleSites,
  addConnectedItemTab: addConnectedDesignTab,
  connectedTabArrival,
  removeConnectedItemTab: removeConnectedDesignTab,
  exportItemCopy: exportSiteCopy,
  importItemCopy: importSiteCopy,
  exportItemFile: exportSiteFile,
  readItemFile: readSiteFile,
  redactItemForCommunity: redactSiteForCommunity,
  redactItemForScope: redactSiteForScope,
  opForScope,
  drainOutbox,
  told,
  outlineNamesFiles: true,
  savers: ['edit'],
});
