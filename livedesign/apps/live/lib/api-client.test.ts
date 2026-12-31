// @vitest-environment jsdom
import { describeApiClient } from '@liveworkspace/editor-suites/api-client-suite';
import { vi } from 'vitest';
import * as client from './api-client';
import { apiHeaders, setWorkbenchConfinement } from './api/core';
import { GUEST_TOKEN_STORAGE_KEY } from './guest-token-key';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-client-suite'));
vi.mock('./api/design-grants', async () => (await suite()).grantsMock('design'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());

describeApiClient({
  noun: 'design',
  app: 'livedesign',
  client: {
    ...client,
    apiHeaders,
    apiCreateItem: client.apiCreateDesign,
    apiLoadItem: client.apiLoadDesign,
    apiSaveItemMeta: client.apiSaveDesignMeta,
  },
  images: client,
  setWorkbenchConfinement,
  GUEST_TOKEN_STORAGE_KEY,
  opensLinkBy: 'grant',
  intent: { sent: { mode: 'pages', tabKind: 'diagram' }, words: 'pages:diagram' },
  metaAction: 'save design meta',
  keepsDeck: false,
  squaresTables: true,
});
