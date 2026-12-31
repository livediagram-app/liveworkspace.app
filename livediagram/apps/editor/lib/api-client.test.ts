// @vitest-environment jsdom
import { describeApiClient } from '@liveworkspace/editor-suites/api-client-suite';
import { vi } from 'vitest';
import { DOCUMENT_OPEN_HEADER } from '@livediagram/api-schema';
import * as client from './api-client';
import { apiHeaders, setWorkbenchConfinement } from './api/core';
import { GUEST_TOKEN_STORAGE_KEY } from './guest-token-key';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-client-suite'));
vi.mock('./api/document-grants', async () => (await suite()).grantsMock('document'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());

describeApiClient({
  noun: 'document',
  app: 'livediagram',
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
  opensLinkBy: 'api',
  intent: {
    sent: { mode: 'diagram', tabKind: 'diagram', templateFamily: 'retrospective' },
    words: 'diagram:diagram:retrospective',
  },
  openHeader: DOCUMENT_OPEN_HEADER,
  metaAction: 'save document meta',
  keepsDeck: false,
  squaresTables: true,
});
