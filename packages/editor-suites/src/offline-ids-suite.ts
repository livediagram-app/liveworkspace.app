import type { OfflineIdChange } from '@liveworkspace/workbench/lib/offline/offline-ids';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bound } from './bindings';
import type { OfflineTestKit, StoredRecord, SuiteBackend } from './offline-kit';

export type OfflineIdsBindings<Rec extends StoredRecord> = {
  kit: OfflineTestKit<Rec>;
  /** The channel the browser's tabs speak on: the store's own name. */
  channel: string;
  __setOfflineBackend: Bound<[backend: object | null], void>;
  isOfflineId: (id: string) => Promise<boolean>;
  isOfflineIdSync: (id: string) => boolean;
  MissingError: new (id: string) => Error;
  offlineDeleteItem: (id: string) => Promise<void>;
  offlinePutRecord: Bound<[rec: Rec], Promise<void>>;
  offlineSaveItemMeta: Bound<[id: string, patch: object, now: number], Promise<void>>;
  offlineSaveTab: Bound<[id: string, tab: object, now: number], Promise<void>>;
};

/** docs/specs/006-document/offline-mode.md "Persistence architecture": every tab of a browser keeps
 *  its own cache of offline ids, told about the other tabs' changes on a BroadcastChannel. The cache itself is tested in
 *  @liveworkspace/workbench/lib/offline/offline-ids; here, a product's store over it. */
export function describeOfflineIds<Rec extends StoredRecord>(
  bindings: OfflineIdsBindings<Rec>,
): void {
  const { channel, __setOfflineBackend, isOfflineId, isOfflineIdSync, MissingError } = bindings;
  const { offlineDeleteItem, offlinePutRecord, offlineSaveItemMeta, offlineSaveTab } = bindings;
  const { memBackend, testRecord: rec, testTab: tab } = bindings.kit;

  // Another tab of the same browser: its own channel on the same name.
  let otherTab: BroadcastChannel;
  let heard: OfflineIdChange[];
  let backend: SuiteBackend<Rec>;

  // Node delivers channel messages on a later turn of the event loop.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    backend = memBackend();
    __setOfflineBackend(backend);
    heard = [];
    otherTab = new BroadcastChannel(channel);
    otherTab.onmessage = (e: MessageEvent) => heard.push(e.data as OfflineIdChange);
  });

  afterEach(() => {
    otherTab.close();
    __setOfflineBackend(null);
    vi.restoreAllMocks();
  });

  describe('offline ids across tabs', () => {
    it('tells the other tabs when an id is registered and removed', async () => {
      await isOfflineId('d1');
      await offlinePutRecord(rec({ id: 'd1' }));
      await offlineDeleteItem('d1');
      await settle();
      expect(heard).toEqual([
        { kind: 'add', id: 'd1' },
        { kind: 'remove', id: 'd1' },
      ]);
    });
  });

  describe('a write whose record another tab removed', () => {
    it('forgets the id and throws, rather than reporting the save as done', async () => {
      await offlinePutRecord(rec({ id: 'd1' }));
      // Another tab synced or purged it: the record goes, and this tab missed the message.
      await backend.delete('d1');
      await expect(offlineSaveTab('d1', tab('t1'), 200)).rejects.toBeInstanceOf(MissingError);
      expect(isOfflineIdSync('d1')).toBe(false);
      expect(await backend.get('d1')).toBeUndefined();
    });

    it('stays a quiet no-op once this tab has forgotten the id itself (its own sync)', async () => {
      await offlinePutRecord(rec({ id: 'd1' }));
      await offlineDeleteItem('d1');
      await expect(offlineSaveTab('d1', tab('t1'), 200)).resolves.toBeUndefined();
      await expect(offlineSaveItemMeta('d1', { name: 'x' }, 200)).resolves.toBeUndefined();
      expect(await backend.get('d1')).toBeUndefined();
    });
  });
}
