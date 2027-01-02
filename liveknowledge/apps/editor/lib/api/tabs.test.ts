import { describeApiTabs } from '@liveworkspace/editor-suites/api-tabs-suite';
import { sentText } from '@liveworkspace/vitest-config/sent-request';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@liveknowledge/document';
import { SAVE_TIMEOUT_BASE_MS, saveTimeoutMs } from './core';
import { apiLoadTabRevisioned, apiSaveTab, flushDocumentSavesBeacon } from './tabs';
import { resetKeepaliveBudget } from './unload-requests';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/api-tabs-suite'));
vi.mock('../offline/offline-store', async (original) =>
  (await suite()).offlineStoreMock(original, 'document'),
);
vi.mock('../guest-token', async () => (await suite()).guestTokenMock());

describeApiTabs({
  noun: 'document',
  apiLoadTabRevisioned,
  apiSaveTab,
  flushItemSavesBeacon: flushDocumentSavesBeacon,
  SAVE_TIMEOUT_BASE_MS,
  saveTimeoutMs,
  topLevel: { parent: null },
  saysSaveChanges: true,
  resetKeepaliveBudget,
});

describe('flushDocumentSavesBeacon: the page tree', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the metadata list the debounced save sends: a page moved in the last moments is kept', () => {
    const fetched = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response(null, { status: 204 })),
    );
    vi.stubGlobal('fetch', fetched);
    const page = (id: string, extra: Partial<Tab>): Tab => ({
      id,
      name: id,
      elements: [],
      ...extra,
    });
    flushDocumentSavesBeacon({
      ownerId: 'owner-1',
      documentId: 'diag-1',
      shareCode: null,
      loadedTabIds: new Set<string>(),
      orderChanged: true,
      nameChanged: false,
      name: 'My diagram',
      changedTabs: [],
      deletedIds: [],
      // `child` never loaded: only the metadata save carries its move under `root`.
      tabs: [page('root', { folder: 'f' }), page('child', { parent: 'root' })],
    });
    const meta = fetched.mock.calls.find(([url]) => url === '/api/documents/diag-1')!;
    expect(JSON.parse(sentText(meta[1]))).toEqual({
      // No name: it did not change, and another tab of this browser may have given it a new one since.
      tabs: [
        { id: 'root', folder: 'f', folderColor: null, parent: null },
        { id: 'child', parent: 'root' },
      ],
    });
  });
});
