// @vitest-environment jsdom
import { describeApiClient } from '@liveworkspace/editor-suites/api-client-suite';
import { vi } from 'vitest';
import * as client from './api-client';
import { apiHeaders, setWorkbenchConfinement } from './api/core';
import { GUEST_TOKEN_STORAGE_KEY } from './guest-token-key';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-client-suite'));
vi.mock('./api/document-grants', async () => (await suite()).grantsMock('document'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());

describeApiClient({
  noun: 'document',
  app: 'livedocuments',
  client: {
    ...client,
    apiHeaders,
    apiCreateItem: client.apiCreateDocument,
    apiLoadItem: client.apiLoadDocument,
    apiSaveItemMeta: client.apiSaveDocumentMeta,
  },
  images: client,
  setWorkbenchConfinement,
  GUEST_TOKEN_STORAGE_KEY,
  opensLinkBy: 'grant',
  intent: { sent: { mode: 'pages' }, words: 'pages' },
  metaAction: 'save document meta',
  keepsDeck: true,
  squaresTables: true,
});
