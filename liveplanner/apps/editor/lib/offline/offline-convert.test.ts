import {
  apiClient,
  calls,
  describeOfflineConvert,
  states,
  store,
} from '@liveworkspace/editor-suites/offline-convert-suite';
import { describe, expect, it, vi } from 'vitest';
import { PROJECT_CONVERSION_HEADER } from '@liveplanner/api-schema';

// Offline Mode conversions (docs/specs/006-project/offline-mode.md).

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/offline-convert-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('project'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());
vi.mock('@/lib/api/core', async () => (await suite()).apiCoreMock());
vi.mock('./offline-store', async () => (await suite()).offlineStoreMock('project'));
vi.mock('../api/items', () => ({
  fetchItems: vi.fn(async () => ({ items: [], rev: 0, nextKey: 1 })),
  fetchCloudItems: vi.fn(async () => ({ items: [], rev: 0, nextKey: 1 })),
}));

vi.mock('../api/card-threads', () => ({
  fetchCloudThreads: vi.fn(async () => []),
}));

vi.mock('../api/sheets', () => ({
  fetchAllSheets: vi.fn(async () => []),
  fetchCloudSheets: vi.fn(async () => []),
  sheetAsCreate: (s: unknown) => s,
}));

const items = await import('../api/items');
const sheets = await import('../api/sheets');
const threadsApi = await import('../api/card-threads');
const { planQueueKey } = await import('../offline-queue/plan-queue');
const convert = await import('./offline-convert');
const { SyncStillSavingError, saveOfflineToCloud, takeCloudOffline } = convert;
const { OfflineSyncIncompleteError } = await import('./offline-sync');

describeOfflineConvert({
  conversionHeader: PROJECT_CONVERSION_HEADER,
  convert,
  OfflineSyncIncompleteError,
  keepsDeck: false,
  images: false,
  library: false,
});

describe('a plan’s own stores move with it', () => {
  it('carries the template’s starter rules a plan kept Offline kept, for the cloud create to make', async () => {
    // docs/specs/026-plan/plan-templates.md "Starter rules": made when it is saved to the cloud.
    const starterRules = { template: 'kanban', timeZone: 'Europe/London' };
    store.offlineGetRecord.mockResolvedValueOnce({
      id: 'd1',
      name: 'Roadmap',
      tabs: [],
      starterRules,
    });
    await saveOfflineToCloud('d1', 'owner');
    expect(apiClient.apiCreateItem.mock.calls[0]![1]).toMatchObject({ starterRules });
  });

  it('asks for no starter rules for a plan that kept none', async () => {
    await saveOfflineToCloud('d1', 'owner');
    expect(apiClient.apiCreateItem.mock.calls[0]![1]).not.toHaveProperty('starterRules');
  });

  it('uploads again when a comment was written during the upload', async () => {
    // A thread write moves neither the save time nor the cards' revision.
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const thread = { id: 'th-1', rev: 0, updatedAt: 5, cards: [], comments: [] };
    const commented = { id: 'd1', name: 'Roadmap', tabs: [], threads: [thread] };
    states.push(commented, commented);
    await saveOfflineToCloud('d1', 'owner');
    expect(apiClient.apiCreateItem).toHaveBeenCalledTimes(2);
    expect(calls.at(-1)).toBe('offlineDeleteItem');
  });

  it('keeps the local copy when the cloud copy is short of sheets', async () => {
    // A create that resolves to an existing row never re-seeds the stores, so a retried sync
    // could land without them; deleting the local copy then would lose them.
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    store.offlineGetRecord.mockResolvedValueOnce({
      id: 'd1',
      name: 'Roadmap',
      tabs: [],
      sheets: [{ id: 's1', rev: 0, updatedAt: 1 }],
    });
    await expect(saveOfflineToCloud('d1', 'owner')).rejects.toMatchObject({
      reason: 'stores_short',
    });
    expect(store.offlineDeleteIfUnchanged).not.toHaveBeenCalled();
    expect(calls).toEqual(['apiCreateItem', 'apiDelete']);
  });

  it('checks the cloud stores only for a record that has some', async () => {
    await saveOfflineToCloud('d1', 'owner');
    expect(items.fetchCloudItems).not.toHaveBeenCalled();
    expect(sheets.fetchCloudSheets).not.toHaveBeenCalled();
  });

  it('refuses while a card change still waits in this browser, deleting nothing', async () => {
    const change = { id: 'w1', seq: 1, store: 'items', write: { kind: 'delete', id: 'i1' } };
    const kept = new Map([
      [planQueueKey('d1', 'owner'), JSON.stringify({ v: 1, changes: [change] })],
    ]);
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null });
    try {
      await expect(takeCloudOffline('d1', 'owner')).rejects.toBeInstanceOf(SyncStillSavingError);
      expect(calls).toEqual([]);
      kept.clear();
      await takeCloudOffline('d1', 'owner');
      expect(calls).toEqual(['offlinePutRecord', 'apiDelete']);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps the threads the plan stores, on its own cards, and leaves shared-in ones behind', async () => {
    const thread = (id: string, home: string, cards: { projectId: string; itemId: string }[]) => ({
      id,
      home,
      title: id,
      resolved: false,
      comments: [{ id: 'c', text: 'x', createdAt: 1, authorName: 'A', authorColor: '#000' }],
      createdAt: 1,
      createdBy: { name: 'A', color: '#000' },
      updatedAt: 1,
      rev: 1,
      cards: cards.map((c) => ({ ...c, key: 1 })),
    });
    vi.mocked(threadsApi.fetchCloudThreads).mockResolvedValueOnce([
      thread('th-home', 'd1', [
        { projectId: 'd1', itemId: 'i1' },
        { projectId: 'other', itemId: 'i9' },
      ]),
      thread('th-in', 'other', [{ projectId: 'd1', itemId: 'i1' }]),
    ] as never);
    await takeCloudOffline('d1', 'owner');
    const rec = store.offlinePutRecord.mock.calls[0]![0] as {
      threads?: { id: string; cards: { projectId: string }[] }[];
    };
    expect(rec.threads?.map((t) => t.id)).toEqual(['th-home']);
    expect(rec.threads?.[0]!.cards.map((c) => c.projectId)).toEqual(['d1']);
  });
});

describe('syncFailureMessage', () => {
  it('says yours was kept when a store came up short', () => {
    expect(convert.syncFailureMessage(new OfflineSyncIncompleteError('stores_short'))).toMatch(
      /yours was kept/i,
    );
  });
});
