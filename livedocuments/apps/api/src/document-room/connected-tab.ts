// A connected tab the index adds to this document (liveworkspace/docs/specs/004-index/connected-tabs.md "Both ways"), and the
// one it takes back: @liveworkspace/api-core's writes (connected-tab.ts), bound to how this app stores a tab and to the
// document-meta op that shows it to everyone with the document open.

import { createConnectedTabs } from '@liveworkspace/api-core/connected-tab';
import type { RoomOp } from '@livedocuments/api-schema';
import { deleteTabRow, tabWriteStatements } from '../db/tabs';
import type { DocumentEnv } from '../types';
import { readDocumentMeta, readDocumentOutline } from './document-content';

const connectedTabs = createConnectedTabs({
  db: (env: DocumentEnv) => env.DOCUMENT_DB,
  linkTable: 'document_tabs',
  itemColumn: 'document_id',
  isStarted: async (env, documentId) => (await readDocumentMeta(env, documentId)) !== null,
  insertTab: (env, documentId, tab, orderIndex) =>
    tabWriteStatements(env, documentId, tab, orderIndex, { advance: true }),
  deleteTab: (env, documentId, tabId) => deleteTabRow(env, documentId, tabId, { keepLast: true }),
  outline: (...args) => readDocumentOutline(...args),
  opKind: 'document-meta',
  filedAt: (t) => ({
    ...(t.folder ? { folder: t.folder } : {}),
    ...(t.folderColor ? { folderColor: t.folderColor } : {}),
  }),
});

/** The reverse write, or `not_found` for a document not started. */
export const addConnectedDocumentTab = connectedTabs.add;

/** Takes back the tab holding this connection, a document's last tab kept. */
export const removeConnectedDocumentTab = connectedTabs.remove;

/** The document's tabs as an editor's own tab add sends them. */
export const connectedTabArrival: (env: DocumentEnv, documentId: string) => Promise<RoomOp | null> =
  connectedTabs.arrival;
