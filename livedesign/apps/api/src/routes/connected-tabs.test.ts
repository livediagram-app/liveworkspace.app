import { describeConnectedTabs } from '@liveworkspace/api-core/testing/connected-tabs-suite';
import { vi } from 'vitest';
import { sqliteD1 } from '../test-sqlite-d1';
import { deleteTabRow } from '../db/tabs';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';
import {
  addConnectedDesignTab,
  connectedTabArrival,
  removeConnectedDesignTab,
} from '../design-room/connected-tab';
import { exportDesignCopy, importDesignCopy } from '../design-room/design-content';
import { exportDesignFile, readDesignFile } from '../design-room/design-file';
import { redactDesignForCommunity, redactDesignForScope } from '../redact-design';
import { opForScope } from '../room-scope';
import { drainOutbox } from '../design-room/design-outbox';

const told = { confirm: vi.fn(), remove: vi.fn() };
vi.mock('../index-service', async (original) => ({
  ...(await original<typeof import('../index-service')>()),
  indexAppClient: () => ({
    confirmConnection: async (...args: unknown[]) => void told.confirm(...args),
    removeConnection: async (...args: unknown[]) => void told.remove(...args),
  }),
}));

describeConnectedTabs({
  item: 'design',
  sqliteD1,
  deleteTabRow,
  makeTestRouteContext,
  handleItems: handleDesigns,
  addConnectedItemTab: addConnectedDesignTab,
  connectedTabArrival,
  removeConnectedItemTab: removeConnectedDesignTab,
  exportItemCopy: exportDesignCopy,
  importItemCopy: importDesignCopy,
  exportItemFile: exportDesignFile,
  readItemFile: readDesignFile,
  redactItemForCommunity: redactDesignForCommunity,
  redactItemForScope: redactDesignForScope,
  opForScope,
  drainOutbox,
  told,
  outlineNamesFiles: true,
  savers: ['edit'],
});
