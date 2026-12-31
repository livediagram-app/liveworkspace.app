import { describeConnectedTabs } from '@liveworkspace/api-core/testing/connected-tabs-suite';
import { vi } from 'vitest';
import { sqliteD1 } from '../test-sqlite-d1';
import { deleteTabRow } from '../db/tabs';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';
import {
  addConnectedDocumentTab,
  connectedTabArrival,
  removeConnectedDocumentTab,
} from '../document-room/connected-tab';
import { exportDocumentCopy, importDocumentCopy } from '../document-room/document-content';
import { exportDocumentFile, readDocumentFile } from '../document-room/document-file';
import { redactDocumentForCommunity, redactDocumentForScope } from '../redact-document';
import { opForScope } from '../room-scope';
import { drainOutbox } from '../document-room/document-outbox';

const told = { confirm: vi.fn(), remove: vi.fn() };
vi.mock('../index-service', async (original) => ({
  ...(await original<typeof import('../index-service')>()),
  indexAppClient: () => ({
    confirmConnection: async (...args: unknown[]) => void told.confirm(...args),
    removeConnection: async (...args: unknown[]) => void told.remove(...args),
  }),
}));

describeConnectedTabs({
  item: 'document',
  sqliteD1,
  deleteTabRow,
  makeTestRouteContext,
  handleItems: handleDocuments,
  addConnectedItemTab: addConnectedDocumentTab,
  connectedTabArrival,
  removeConnectedItemTab: removeConnectedDocumentTab,
  exportItemCopy: exportDocumentCopy,
  importItemCopy: importDocumentCopy,
  exportItemFile: exportDocumentFile,
  readItemFile: readDocumentFile,
  redactItemForCommunity: redactDocumentForCommunity,
  redactItemForScope: redactDocumentForScope,
  opForScope,
  drainOutbox,
  told,
  outlineNamesFiles: false,
  savers: ['participate', 'edit'],
  looseTab: { parent: null },
});
