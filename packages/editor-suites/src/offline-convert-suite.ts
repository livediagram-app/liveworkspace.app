import { ApiError } from '@liveworkspace/workbench/lib/api/api-error';
import { SessionTokenUnavailableError } from '@liveworkspace/workbench/lib/api/core';
import { MOVE_WAIT_MS } from '@liveworkspace/workbench/lib/offline/while-it-moves';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { nounCapitalised, type Bound } from './bindings';

// Offline Mode conversions (docs/specs/006-document/offline-mode.md). "Take offline" DELETES the server copy,
// so the ordering here is the difference between a failed conversion and a lost
// item. The module's header states the rules; nothing checked them.
//
// These mock the collaborators on purpose. The assertions are about SEQUENCE
// and ROLLBACK: did the destination get written before the source was removed,
// does a failure leave the surviving copy alone, which is what a mock can
// actually prove. Nothing here asserts what a mock returns.

type Mocks<Name extends string> = Record<Name, Mock>;

/** Each write a conversion makes, in order. */
export const calls: string[] = [];

/** The successive states the record is in when a sync goes to remove it (a write landing during
 *  the upload); once used up, it is the record the sync read. */
export const states: unknown[] = [];

export const apiClient: Mocks<'apiCreateItem' | 'apiLoadItem' | 'apiLoadTab'> = {
  apiCreateItem: vi.fn(async () => {
    calls.push('apiCreateItem');
  }),
  apiLoadItem: vi.fn(async () => ({ id: 'd1', name: 'Roadmap', tabs: [{ id: 't1' }] })),
  apiLoadTab: vi.fn(async () => ({ id: 't1', name: 'Tab 1', elements: [] })),
};
export const apiClientMock = (noun: string): object => ({
  [`apiCreate${nounCapitalised(noun)}`]: apiClient.apiCreateItem,
  [`apiLoad${nounCapitalised(noun)}`]: apiClient.apiLoadItem,
  apiLoadTab: apiClient.apiLoadTab,
});

// Favourites were removed: neither direction asks the index anything.
const indexClient = {
  getItem: vi.fn(async () => ({ item: { id: 'd1' } })),
  favourite: vi.fn(async () => {
    calls.push('favourite');
  }),
};
export const indexClientMock = (): object => ({ indexClient });

export const apiDelete: Mock = vi.fn(async () => {
  calls.push('apiDelete');
});
// The real errors: what tells a lapsed sign-in from a refusal reads their class.
export const apiCoreMock = (): object => ({
  API_BASE: '/api',
  ApiError,
  SessionTokenUnavailableError,
  apiDelete,
  apiHeaders: async () => ({}),
  // Take Offline asks the server itself after a delete that failed: what it says of its copy.
  apiFetch: async () => {
    if (cloud.status === null) throw new Error('offline');
    return new Response(null, { status: cloud.status });
  },
});
/** What the server answers of the item, null for nothing at all. */
export const cloud: { status: number | null } = { status: 200 };

const images: Mocks<'embedTabImages' | 'uploadEmbeddedImages'> = {
  embedTabImages: vi.fn(async (tabs: unknown) => tabs),
  uploadEmbeddedImages: vi.fn(async (_owner: string, tabs: unknown) => ({
    tabs,
    imageIds: new Map(),
  })),
};
export const offlineImagesMock = (): object => ({
  ...images,
  isDataImageId: (id: string) => id.startsWith('data:'),
  tabImageIds: (t: { elements: { type: string; imageId?: string | null }[] }) =>
    t.elements.flatMap((el) => (el.type === 'image' && el.imageId ? [el.imageId] : [])),
});

export const store: Mocks<
  'offlineDeleteIfUnchanged' | 'offlineDeleteItem' | 'offlineGetRecord' | 'offlinePutRecord'
> = {
  offlineDeleteIfUnchanged: vi.fn(async (_id: string, unchanged: (r: unknown) => boolean) => {
    const rec: unknown = states.length
      ? states.shift()
      : await store.offlineGetRecord.mock.results.at(-1)?.value;
    if (!unchanged(rec)) return { outcome: 'changed', rec };
    calls.push('offlineDeleteItem');
    return { outcome: 'deleted', rec };
  }),
  offlineDeleteItem: vi.fn(async () => {
    calls.push('offlineDeleteItem');
  }),
  offlineGetRecord: vi.fn(async () => ({ id: 'd1', name: 'Roadmap', tabs: [] })),
  offlinePutRecord: vi.fn(async () => {
    calls.push('offlinePutRecord');
  }),
};
export const offlineStoreMock = (noun: string): object => ({
  [`offlineCreate${nounCapitalised(noun)}`]: vi.fn(),
  offlineDeleteIfUnchanged: store.offlineDeleteIfUnchanged,
  [`offlineDelete${nounCapitalised(noun)}`]: store.offlineDeleteItem,
  offlineGetRecord: store.offlineGetRecord,
  offlinePutRecord: store.offlinePutRecord,
});

const componentsApi: Mocks<'apiLoadComponents' | 'cloudPutComponent'> = {
  apiLoadComponents: vi.fn(async () => []),
  cloudPutComponent: vi.fn(async (_owner: string, _item: string, component: unknown) => {
    calls.push('cloudPutComponent');
    return component;
  }),
};
export const componentsApiMock = (): object => componentsApi;

type Saving = () => boolean;

export type OfflineConvertBindings = {
  /** The header that tells the api a delete is a move (`DOCUMENT_CONVERSION_HEADER`). */
  conversionHeader: string;
  convert: {
    ConversionInProgressError: new () => Error;
    conversionInProgress: (id: string) => boolean;
    saveOfflineToCloud: Bound<[id: string, owner: string, saving?: Saving], Promise<unknown>>;
    syncFailureMessage: (error: unknown) => string;
    takeCloudOffline: Bound<
      [id: string, owner: string, shareCode?: null, saving?: Saving],
      Promise<unknown>
    >;
  };
  OfflineSyncIncompleteError: new (reason: 'kept_changing') => Error;
  /** Whether a presentation deck goes with the item, or an old record's is left behind. */
  keepsDeck: boolean;
  /** Whether the product's items hold pictures, embedded before the server copy goes. */
  images: boolean;
  /** Whether the item has a library of main components that moves with it. */
  library: boolean;
};

/** A product's Offline Mode conversions, both ways, over the mocks above. */
export function describeOfflineConvert({
  conversionHeader,
  convert,
  OfflineSyncIncompleteError,
  keepsDeck,
  images: hasImages,
  library,
}: OfflineConvertBindings): void {
  const {
    ConversionInProgressError,
    conversionInProgress,
    saveOfflineToCloud,
    syncFailureMessage,
    takeCloudOffline,
  } = convert;

  beforeEach(() => {
    calls.length = 0;
    states.length = 0;
    cloud.status = 200;
    vi.clearAllMocks();
  });

  describe('saveOfflineToCloud (offline -> cloud)', () => {
    it('creates the cloud copy before removing the local one', () => {
      // A network failure part-way must leave the offline document intact, so the
      // destination has to exist before the source goes.
      return saveOfflineToCloud('d1', 'owner').then(() => {
        expect(calls).toEqual(['apiCreateItem', 'offlineDeleteItem']);
      });
    });

    it('keeps the local copy when the cloud write fails', async () => {
      apiClient.apiCreateItem.mockRejectedValueOnce(new Error('offline'));
      await expect(saveOfflineToCloud('d1', 'owner')).rejects.toThrow();
      expect(store.offlineDeleteIfUnchanged).not.toHaveBeenCalled();
    });

    it('sends nothing to the index for an old record’s star', async () => {
      // Favourites were removed: a star an older record still carries is left behind.
      store.offlineGetRecord.mockResolvedValueOnce({
        id: 'd1',
        name: 'Roadmap',
        tabs: [],
        favourite: true,
      });
      await saveOfflineToCloud('d1', 'owner');
      expect(calls).toEqual(['apiCreateItem', 'offlineDeleteItem']);
    });

    // Tags were removed: a record written while they existed still syncs, its tag
    // ids ignored.
    it('syncs an older record that still carries tag ids, ignoring them', async () => {
      store.offlineGetRecord.mockResolvedValueOnce({
        id: 'd1',
        name: 'Roadmap',
        tabs: [],
        tagIds: ['a', 'b'],
      });
      await saveOfflineToCloud('d1', 'owner');
      expect(calls).toEqual(['apiCreateItem', 'offlineDeleteItem']);
    });

    it('carries the folder and created date, not just the tabs, and the deck where the product keeps one', async () => {
      // The local record is deleted straight after, so whatever the create
      // leaves behind is lost.
      store.offlineGetRecord.mockResolvedValueOnce({
        id: 'd1',
        name: 'Roadmap',
        tabs: [],
        folderId: 'f1',
        createdAt: 123,
        presentation: '{"decks":[]}',
      });
      await saveOfflineToCloud('d1', 'owner');
      const sent: unknown = apiClient.apiCreateItem.mock.calls[0]![1];
      expect(sent).toMatchObject({ folderId: 'f1', createdAt: 123 });
      if (keepsDeck) expect(sent).toMatchObject({ presentation: '{"decks":[]}' });
      else expect(sent).not.toHaveProperty('presentation');
    });

    it.each(['folder_not_found', 'folder_scope_mismatch'])(
      'files the item at the root, saying so, when the server refuses its folder: %s',
      async (code) => {
        // docs/specs/006-document/offline-mode.md: the server refuses by name; the sync decides.
        store.offlineGetRecord.mockResolvedValueOnce({
          id: 'd1',
          name: 'Roadmap',
          tabs: [],
          folderId: 'deleted-since',
        });
        apiClient.apiCreateItem.mockRejectedValueOnce(new ApiError('create document', 404, code));
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        await saveOfflineToCloud('d1', 'owner');
        const creates = apiClient.apiCreateItem.mock.calls;
        expect(creates).toHaveLength(2);
        expect(creates[1]![1]).toMatchObject({ folderId: null });
        expect(warn).toHaveBeenCalledWith(
          `[offline-sync] placement refused reason=${code}, filed at root`,
        );
        expect(calls).toEqual(['apiCreateItem', 'offlineDeleteItem']);
        warn.mockRestore();
      },
    );

    it('fails the sync on any other refusal, keeping the local copy', async () => {
      store.offlineGetRecord.mockResolvedValueOnce({
        id: 'd1',
        name: 'Roadmap',
        tabs: [],
        folderId: 'f1',
      });
      apiClient.apiCreateItem.mockRejectedValueOnce(
        new ApiError('create document', 413, 'payload_too_large'),
      );
      await expect(saveOfflineToCloud('d1', 'owner')).rejects.toThrow();
      expect(apiClient.apiCreateItem).toHaveBeenCalledTimes(1);
      expect(store.offlineDeleteIfUnchanged).not.toHaveBeenCalled();
    });

    it('uploads again when the item changed during the upload, removing the local copy only then', async () => {
      // docs/specs/006-document/offline-mode.md "Save to server": an edit made while the upload ran
      // would be deleted with the local copy, yet missing from the cloud one.
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const edited = { id: 'd1', name: 'Roadmap', tabs: [], savedAt: 2 };
      states.push(edited, edited);
      await saveOfflineToCloud('d1', 'owner');
      const creates = apiClient.apiCreateItem.mock.calls;
      expect(creates).toHaveLength(2);
      // The first cloud copy is taken back (declared a move, so it skips the Trash) before the second.
      expect(calls).toEqual(['apiCreateItem', 'apiDelete', 'apiCreateItem', 'offlineDeleteItem']);
      const opts: unknown = apiDelete.mock.calls[0]![2];
      expect((opts as { extra?: Record<string, string> }).extra).toEqual({
        [conversionHeader]: 'offline',
      });
      expect(warn).toHaveBeenCalledWith('[offline-sync] changed-during-upload attempt=1');
      warn.mockRestore();
    });

    it('gives up, keeping the local copy, when the item changes during every upload', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const at = (savedAt: number) => ({ id: 'd1', name: 'Roadmap', tabs: [], savedAt });
      states.push(at(2), at(3), at(4));
      await expect(saveOfflineToCloud('d1', 'owner')).rejects.toMatchObject({
        name: 'OfflineSyncIncompleteError',
        reason: 'kept_changing',
      });
      expect(apiClient.apiCreateItem).toHaveBeenCalledTimes(3);
      expect(calls).not.toContain('offlineDeleteItem');
      expect(calls.at(-1)).toBe('apiDelete');
    });

    it('refuses an item that is not in the local store', async () => {
      store.offlineGetRecord.mockResolvedValueOnce(undefined);
      await expect(saveOfflineToCloud('missing', 'owner')).rejects.toThrow(/not found/i);
      expect(apiClient.apiCreateItem).not.toHaveBeenCalled();
    });
  });

  describe('takeCloudOffline (cloud -> offline)', () => {
    // The move, with the record it put here as it stands when it goes to take it back.
    const takeWithRecord = (
      now: (rec: { savedAt: number }) => object = (rec) => rec,
    ): Promise<unknown> => {
      store.offlinePutRecord.mockImplementationOnce(async (rec: { savedAt: number }) => {
        calls.push('offlinePutRecord');
        states.push(now(rec));
      });
      return takeCloudOffline('d1', 'owner');
    };

    // docs/specs/006-document/offline-mode.md "Take offline": the server's copy is deleted, so it must hold nothing the copy here does not.
    it('makes the copy again when something was saved while it was made', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const load = apiClient.apiLoadItem;
      for (const savedAt of [1, 2, 2, 2])
        load.mockResolvedValueOnce({
          id: 'd1',
          name: `Saved ${savedAt}`,
          tabs: [{ id: 't1' }],
          savedAt,
        });
      await takeCloudOffline('d1', 'owner');
      expect(calls).toEqual(['offlinePutRecord', 'apiDelete']);
      expect(store.offlinePutRecord.mock.calls[0]![0]).toMatchObject({ name: 'Saved 2' });
      warn.mockRestore();
    });

    it('refuses while the item keeps saving, deleting nothing', async () => {
      vi.useFakeTimers();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const taken = expect(takeCloudOffline('d1', 'owner', null, () => true)).rejects.toThrow(
          'Try again in a moment',
        );
        await vi.advanceTimersByTimeAsync(MOVE_WAIT_MS + 1_000);
        await taken;
        expect(calls).toEqual([]);
      } finally {
        warn.mockRestore();
        vi.useRealTimers();
      }
    });

    it('keeps the personal folder on the offline record, and the deck where the product keeps one', async () => {
      apiClient.apiLoadItem.mockResolvedValueOnce({
        id: 'd1',
        name: 'Roadmap',
        tabs: [{ id: 't1' }],
        folderId: 'f1',
        teamId: null,
        presentation: '{"decks":[]}',
      });
      await takeCloudOffline('d1', 'owner');
      const kept: unknown = store.offlinePutRecord.mock.calls[0]![0];
      expect(kept).toMatchObject({ folderId: 'f1' });
      if (keepsDeck) expect(kept).toMatchObject({ presentation: '{"decks":[]}' });
      else expect(kept).not.toHaveProperty('presentation');
    });

    it('takes an item offline without reading the index (Favourites were removed)', async () => {
      await takeCloudOffline('d1', 'owner');
      expect(indexClient.getItem).not.toHaveBeenCalled();
      expect(store.offlinePutRecord.mock.calls[0]![0]).not.toHaveProperty('favourite');
    });

    it('writes the local copy before deleting the server one', async () => {
      await takeCloudOffline('d1', 'owner');
      expect(calls).toEqual(['offlinePutRecord', 'apiDelete']);
    });

    it('rolls the local copy back when the server delete fails', async () => {
      // Both copies registered under one id would shadow the live cloud document
      // behind a stale offline fork. Data-safe: the server still holds it all.
      apiDelete.mockRejectedValueOnce(new Error('500'));
      await expect(takeWithRecord()).rejects.toThrow('500');
      expect(store.offlineDeleteIfUnchanged).toHaveBeenCalledWith('d1', expect.any(Function));
      expect(calls).toEqual(['offlinePutRecord', 'offlineDeleteItem']);
    });

    // docs/specs/006-document/offline-mode.md "Edits made while it moves": a delete whose answer was lost may have been
    // done, and then the copy here is the only one.
    it('keeps the local copy when the server has none any more, and the move is done', async () => {
      apiDelete.mockRejectedValueOnce(new Error('connection lost'));
      cloud.status = 404;
      await takeWithRecord();
      expect(store.offlineDeleteIfUnchanged).not.toHaveBeenCalled();
    });

    it('keeps both copies, saying so, when the server cannot say', async () => {
      apiDelete.mockRejectedValueOnce(new Error('connection lost'));
      cloud.status = null;
      await expect(takeWithRecord()).rejects.toThrow(/This browser has a full copy/);
      expect(store.offlineDeleteIfUnchanged).not.toHaveBeenCalled();
    });

    it('keeps both copies when a closing tab wrote its last edit to the one here', async () => {
      apiDelete.mockRejectedValueOnce(new Error('500'));
      await expect(takeWithRecord((rec) => ({ ...rec, savedAt: rec.savedAt + 1 }))).rejects.toThrow(
        /This browser has a full copy/,
      );
      expect(calls).toEqual(['offlinePutRecord']);
    });

    it('says both copies are left when the rollback also fails', async () => {
      // The caller must not be told the conversion succeeded because the cleanup threw on the way out.
      apiDelete.mockRejectedValueOnce(new Error('500'));
      store.offlineDeleteIfUnchanged.mockRejectedValueOnce(new Error('idb gone'));
      await expect(takeCloudOffline('d1', 'owner')).rejects.toThrow(/This browser has a full copy/);
    });

    it('refuses an item the server does not have', async () => {
      apiClient.apiLoadItem.mockResolvedValueOnce(null);
      await expect(takeCloudOffline('nope', 'owner')).rejects.toThrow(/not found/i);
      expect(store.offlinePutRecord).not.toHaveBeenCalled();
    });

    it('aborts when a tab fails to load, leaving the server copy intact', async () => {
      // This used to assert the opposite (that the conversion carried on and
      // deleted the server document) under the name "keeps going … rather than
      // losing the rest". Carrying on is what loses: the offline record is
      // written from the tabs that survived, the server copy is deleted, and the
      // failed tab's elements exist nowhere. Nothing is recoverable and the user
      // is told it worked.
      apiClient.apiLoadTab.mockRejectedValueOnce(new Error('flaky'));
      await expect(takeCloudOffline('d1', 'owner')).rejects.toThrow(/tab load incomplete/i);
      expect(store.offlinePutRecord).not.toHaveBeenCalled();
      expect(apiDelete).not.toHaveBeenCalled();
    });

    it('aborts on a tab that 404s without throwing', async () => {
      // The second null path, and the easier one to hit: `expectOkOrNull` maps a
      // 404 to null rather than an error, so a tab that momentarily isn't there
      // never reaches the `.catch` at all.
      apiClient.apiLoadTab.mockResolvedValueOnce(null);
      await expect(takeCloudOffline('d1', 'owner')).rejects.toThrow(/tab load incomplete/i);
      expect(apiDelete).not.toHaveBeenCalled();
    });
  });

  if (hasImages)
    describe('takeCloudOffline: a picture before its row', () => {
      it('embeds images before the server delete, never after', async () => {
        // Once the document row is gone its images count as unused, and the api's
        // 30-day reaper deletes the bytes the offline copy still points at.
        await takeCloudOffline('d1', 'owner');
        const embedOrder = images.embedTabImages.mock.invocationCallOrder[0]!;
        const deleteOrder = apiDelete.mock.invocationCallOrder[0]!;
        expect(embedOrder).toBeLessThan(deleteOrder);
      });

      it('aborts before the delete if any image failed to embed', async () => {
        // Best-effort embedding is fine; signing the stragglers up for the reaper
        // is not. The server copy and its images must survive.
        images.embedTabImages.mockResolvedValueOnce([
          { id: 't1', elements: [{ type: 'image', imageId: 'r2-abc' }] },
        ]);
        await expect(takeCloudOffline('d1', 'owner')).rejects.toThrow(/embed incomplete/i);
        expect(apiDelete).not.toHaveBeenCalled();
        expect(store.offlinePutRecord).not.toHaveBeenCalled();
      });
    });

  if (library)
    describe('a library moves with its item', () => {
      it('puts the library on the cloud copy before the local one goes', async () => {
        store.offlineGetRecord.mockResolvedValueOnce({
          id: 'd1',
          name: 'Roadmap',
          tabs: [],
          components: [
            { id: 'c1', name: 'Header', width: 1, height: 1, elements: [], updatedAt: 1 },
          ],
        });
        await saveOfflineToCloud('d1', 'owner');
        expect(calls).toEqual(['apiCreateItem', 'cloudPutComponent', 'offlineDeleteItem']);
      });

      // Nothing is half-uploaded (docs/specs/006-site/offline-mode.md): a cloud copy left without its library would draw
      // every instance as missing and sit beside the local copy under one id.
      it('takes the cloud copy back when a main fails to go up', async () => {
        store.offlineGetRecord.mockResolvedValueOnce({
          id: 'd1',
          name: 'Roadmap',
          tabs: [],
          components: [
            { id: 'c1', name: 'Header', width: 1, height: 1, elements: [], updatedAt: 1 },
          ],
        });
        componentsApi.cloudPutComponent.mockRejectedValueOnce(new Error('offline'));
        await expect(saveOfflineToCloud('d1', 'owner')).rejects.toThrow('offline');
        expect(calls).toEqual(['apiCreateItem', 'apiDelete']);
        expect(store.offlineDeleteIfUnchanged).not.toHaveBeenCalled();
      });

      it('carries the library onto the offline record, and none when it has none', async () => {
        componentsApi.apiLoadComponents.mockResolvedValueOnce([
          { id: 'c1', name: 'Header', width: 1, height: 1, elements: [], updatedAt: 1 },
        ]);
        await takeCloudOffline('d1', 'owner');
        expect(store.offlinePutRecord.mock.calls[0]![0]).toMatchObject({
          components: [{ id: 'c1' }],
        });
        await takeCloudOffline('d1', 'owner');
        expect(store.offlinePutRecord.mock.calls[1]![0]).not.toHaveProperty('components');
      });
    });

  describe('conversions declare themselves to the worker', () => {
    // Both conversions reuse ordinary endpoints, so the worker cannot tell them
    // from a real delete / a real create unless the request says so, and
    // undeclared it recorded exactly that, telling the owner in danger red that a
    // document they had just moved into this browser was deleted (docs/specs/006-document/offline-mode.md +
    // docs/specs/013-workspace/history.md).
    it('marks the take-offline DELETE as an offline conversion', async () => {
      await takeCloudOffline('d1', 'owner');
      const opts: unknown = apiDelete.mock.calls[0]![2];
      expect((opts as { extra?: Record<string, string> }).extra).toEqual({
        [conversionHeader]: 'offline',
      });
    });

    it('marks the sync POST as a sync conversion', async () => {
      await saveOfflineToCloud('off-1', 'owner');
      const call = apiClient.apiCreateItem.mock.calls[0]!;
      expect(call[2]).toEqual({ conversion: 'sync' });
    });
  });

  describe('one conversion per item at a time', () => {
    // The menu that starts a conversion unmounts when it closes, so its own guard went with it and a
    // second menu could start an overlapping conversion of the same document.
    it('refuses a second conversion of an item while the first runs, then allows the next', async () => {
      let land: () => void = () => {};
      apiClient.apiCreateItem.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            land = () => resolve(undefined);
          }),
      );
      const first = saveOfflineToCloud('d1', 'owner');
      expect(conversionInProgress('d1')).toBe(true);
      await expect(saveOfflineToCloud('d1', 'owner')).rejects.toBeInstanceOf(
        ConversionInProgressError,
      );
      await expect(takeCloudOffline('d1', 'owner')).rejects.toBeInstanceOf(
        ConversionInProgressError,
      );
      land();
      await first;
      expect(conversionInProgress('d1')).toBe(false);
      expect(apiClient.apiCreateItem).toHaveBeenCalledTimes(1);
      await expect(saveOfflineToCloud('d1', 'owner')).resolves.toMatchObject({ id: 'd1' });
    });

    it('lets a failed conversion be tried again', async () => {
      apiClient.apiCreateItem.mockRejectedValueOnce(new Error('offline'));
      await expect(saveOfflineToCloud('d1', 'owner')).rejects.toThrow('offline');
      expect(conversionInProgress('d1')).toBe(false);
    });
  });

  describe('syncFailureMessage', () => {
    it('names the size cap for a 413, so it does not read as a connection blip', () => {
      const e = new ApiError('sync', 413, null);
      expect(syncFailureMessage(e)).toMatch(/too large to sync/i);
      expect(syncFailureMessage(e)).not.toMatch(/connection/i);
    });

    it('says the local copy is safe when the sync stopped itself', async () => {
      expect(syncFailureMessage(new OfflineSyncIncompleteError('kept_changing'))).toMatch(
        /kept changing/i,
      );
    });

    it('asks to sign in on a 401 or a missing session token, not to check the connection', () => {
      for (const e of [new ApiError('sync', 401, null), new SessionTokenUnavailableError()]) {
        expect(syncFailureMessage(e)).toMatch(/sign in/i);
        expect(syncFailureMessage(e)).not.toMatch(/connection/i);
      }
    });

    it('falls back to the connection wording for anything else', () => {
      expect(syncFailureMessage(new ApiError('sync', 500, null))).toMatch(/connection/i);
      expect(syncFailureMessage(new Error('offline'))).toMatch(/connection/i);
      expect(syncFailureMessage(undefined)).toMatch(/connection/i);
    });
  });
}
