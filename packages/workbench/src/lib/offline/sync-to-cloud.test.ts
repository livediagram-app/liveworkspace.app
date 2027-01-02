// The order of a sync (each product's docs/specs/006-*/offline-mode.md "Save to server"): the local copy, the only one
// until the cloud holds it, goes last and only if nothing changed while it went up. Each editor's offline-convert tests
// run it over that editor's own upload.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createFiled,
  createOfflineSync,
  OfflineSyncIncompleteError,
  takeBackCloudCopy,
  type OfflineSyncConfig,
} from './sync-to-cloud';

type Rec = { id: string; body: string };

function world(body = 'one') {
  const local = new Map<string, Rec>([['d1', { id: 'd1', body }]]);
  const cloud = new Map<string, string>();
  let onUpload = (_n: number) => {};
  let uploads = 0;
  const config: OfflineSyncConfig<Rec, string> = {
    noun: 'plan',
    getRecord: async (id) => local.get(id) ?? null,
    upload: async (rec) => {
      cloud.set(rec.id, rec.body);
      onUpload(++uploads);
      return rec.body;
    },
    uploadMark: (rec) => rec.body,
    deleteIfUnchanged: async (id, unchanged) => {
      const now = local.get(id);
      if (!now) return { outcome: 'missing' };
      if (!unchanged(now)) return { outcome: 'changed', rec: now };
      local.delete(id);
      return { outcome: 'deleted', rec: now };
    },
    cloudHoldsStores: null,
    deleteCloudCopy: async (id) => cloud.delete(id),
  };
  return { local, cloud, config, whenUploading: (fn: typeof onUpload) => (onUpload = fn) };
}

describe('sync to the cloud', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));
  afterEach(() => void vi.restoreAllMocks());

  it('uploads the record, then lets the local copy go', async () => {
    const w = world();
    expect(await createOfflineSync(w.config)('d1', 'me')).toEqual({ id: 'd1', uploads: ['one'] });
    expect(w.cloud.get('d1')).toBe('one');
    expect(w.local.size).toBe(0);
  });

  it('keeps the local copy when the upload fails', async () => {
    const w = world();
    const upload = () => Promise.reject(new Error('offline'));
    await expect(createOfflineSync({ ...w.config, upload })('d1', 'me')).rejects.toThrow('offline');
    expect(w.local.get('d1')?.body).toBe('one');
  });

  it('uploads again when the record changed while it went up', async () => {
    const w = world();
    w.whenUploading((n) => n === 1 && w.local.set('d1', { id: 'd1', body: 'two' }));
    expect((await createOfflineSync(w.config)('d1', 'me')).uploads).toEqual(['one', 'two']);
    expect(w.cloud.get('d1')).toBe('two');
    expect(w.local.size).toBe(0);
  });

  it('gives up after three uploads of a record that keeps changing, with the local copy kept', async () => {
    const w = world();
    w.whenUploading((n) => w.local.set('d1', { id: 'd1', body: `edit ${n}` }));
    await expect(createOfflineSync(w.config)('d1', 'me')).rejects.toMatchObject({
      name: 'OfflineSyncIncompleteError',
      reason: 'kept_changing',
    });
    expect(w.local.get('d1')?.body).toBe('edit 3');
    expect(w.cloud.size).toBe(0);
  });

  it('keeps the local copy when the cloud one came up short of its stores', async () => {
    const w = world();
    const sync = createOfflineSync({ ...w.config, cloudHoldsStores: async () => false });
    await expect(sync('d1', 'me')).rejects.toBeInstanceOf(OfflineSyncIncompleteError);
    expect(w.local.size).toBe(1);
    expect(w.cloud.size).toBe(0);
    const held = createOfflineSync({ ...w.config, cloudHoldsStores: async () => true });
    expect((await held('d1', 'me')).id).toBe('d1');
  });

  it('ends well when another browser tab finished the sync first', async () => {
    const w = world();
    w.whenUploading(() => w.local.delete('d1'));
    expect((await createOfflineSync(w.config)('d1', 'me')).id).toBe('d1');
    expect(w.cloud.get('d1')).toBe('one');
  });

  it("says in the product's word that there is no such record", async () => {
    await expect(createOfflineSync(world().config)('gone', 'me')).rejects.toThrow(
      'offline plan not found',
    );
  });

  it('logs a take-back that failed and goes on', async () => {
    await takeBackCloudCopy(() => Promise.reject(new Error('down')));
    expect(console.warn).toHaveBeenCalledWith('[offline-sync] take-back failed', expect.any(Error));
  });
});

describe('createFiled', () => {
  const codeOf = (err: unknown) => (err as { code?: string }).code ?? null;
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));
  afterEach(() => void vi.restoreAllMocks());

  it('files the item where the record was', async () => {
    const create = vi.fn(async () => {});
    await createFiled(create, 'f1', codeOf);
    expect(create.mock.calls).toEqual([['f1']]);
  });

  it.each(['folder_not_found', 'folder_scope_mismatch'])(
    'files it at the root when the server answers %s',
    async (code) => {
      const create = vi.fn(async (folderId: string | null) => {
        if (folderId) throw Object.assign(new Error('no'), { code });
      });
      await createFiled(create, 'f1', codeOf);
      expect(create.mock.calls).toEqual([['f1'], [null]]);
    },
  );

  it('lets any other failure through, writing nothing twice', async () => {
    const create = vi.fn(() => Promise.reject(new Error('network')));
    await expect(createFiled(create, 'f1', codeOf)).rejects.toThrow('network');
    expect(create).toHaveBeenCalledTimes(1);
  });
});
