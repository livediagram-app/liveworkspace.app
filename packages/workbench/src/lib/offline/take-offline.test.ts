// The order of Take Offline (each product's docs/specs/006-*/offline-mode.md): the server's copy, the only one until this
// browser holds the item whole, is deleted last. Each editor's offline-convert tests run it over its own download.

import { describe, expect, it, vi } from 'vitest';
import {
  BothCopiesError,
  cloudCopyOf,
  createTakeOffline,
  everyTab,
  takeOfflineFailure,
  type TakeOfflineConfig,
} from './take-offline';

type Rec = { id: string; body: string };

function world() {
  const local = new Map<string, Rec>();
  const cloud = new Map([['d1', 'one']]);
  const config: TakeOfflineConfig<Rec> = {
    download: async (id) => ({ rec: { id, body: cloud.get(id)! }, savedAt: 1 }),
    savedAtNow: async () => 1,
    changesWait: null,
    refuse: () => new Error('still saving'),
    putRecord: async (rec) => void local.set(rec.id, rec),
    takeBackRecord: async (rec) => local.get(rec.id) === rec && local.delete(rec.id),
    deleteCloudCopy: async (id) => cloud.delete(id),
    cloudCopy: async (id) => (cloud.has(id) ? 'there' : 'gone'),
  };
  return { local, cloud, config };
}

describe('take offline', () => {
  it('writes the item here, then deletes the copy on the server', async () => {
    const w = world();
    await createTakeOffline(w.config)('d1', 'me');
    expect(w.local.get('d1')?.body).toBe('one');
    expect(w.cloud.size).toBe(0);
  });

  it('deletes nothing when this browser refused the record', async () => {
    const w = world();
    const putRecord = () => Promise.reject(new Error('quota'));
    await expect(createTakeOffline({ ...w.config, putRecord })('d1', 'me')).rejects.toThrow(
      'quota',
    );
    expect(w.cloud.get('d1')).toBe('one');
  });

  it('takes the local copy back when the server kept its own', async () => {
    const w = world();
    const deleteCloudCopy = () => Promise.reject(new Error('down'));
    const take = createTakeOffline({ ...w.config, deleteCloudCopy });
    await expect(take('d1', 'me')).rejects.toThrow('down');
    expect(w.local.size).toBe(0);
    // When that fails too, both are left, and the person is told.
    const takeBackRecord = () => Promise.reject(new Error('locked'));
    const stuck = createTakeOffline({ ...w.config, deleteCloudCopy, takeBackRecord });
    await expect(stuck('d1', 'me')).rejects.toBeInstanceOf(BothCopiesError);
    expect(w.local.get('d1')?.body).toBe('one');
  });

  it('is done when the delete went through and only its answer was lost', async () => {
    const w = world();
    const deleteCloudCopy = async (id: string) => {
      w.cloud.delete(id);
      throw new Error('connection lost');
    };
    await createTakeOffline({ ...w.config, deleteCloudCopy })('d1', 'me');
    expect(w.local.get('d1')?.body).toBe('one');
  });

  it('keeps both copies when nothing can say whether the server has one', async () => {
    const w = world();
    const deleteCloudCopy = () => Promise.reject(new Error('down'));
    const cloudCopy = async () => 'unknown' as const;
    const take = createTakeOffline({ ...w.config, deleteCloudCopy, cloudCopy });
    await expect(take('d1', 'me')).rejects.toBeInstanceOf(BothCopiesError);
    expect(w.local.size).toBe(1);
  });

  it('waits for the edit still to be saved, and starts once it is', async () => {
    const w = world();
    let saving = true;
    const saves = setTimeout(() => {
      w.cloud.set('d1', 'two');
      saving = false;
    }, 150);
    await createTakeOffline(w.config)('d1', 'me', null, () => saving);
    clearTimeout(saves);
    expect(w.local.get('d1')?.body).toBe('two');
  });

  it('refuses while a change of the item waits to be sent', async () => {
    const w = world();
    const download = vi.fn(w.config.download);
    const changesWait = vi.fn(() => true);
    const take = createTakeOffline({ ...w.config, download, changesWait });
    await expect(take('d1', 'me')).rejects.toThrow('still saving');
    expect(changesWait).toHaveBeenCalledWith('d1', 'me');
    expect(download).not.toHaveBeenCalled();
    expect(w.cloud.size).toBe(1);
  });
});

describe('what the server says of its copy', () => {
  it.each([
    [200, 'there'],
    [404, 'gone'],
    [410, 'gone'],
    [500, 'unknown'],
    [403, 'unknown'],
  ])('reads %s as %s', async (status, says) => {
    expect(await cloudCopyOf(async () => ({ status }))).toBe(says);
    expect(await cloudCopyOf(() => Promise.reject(Object.assign(new Error(), { status })))).toBe(
      says,
    );
  });

  it('cannot tell from no answer at all', async () => {
    expect(await cloudCopyOf(() => Promise.reject(new Error('offline')))).toBe('unknown');
  });

  it('says both copies are left in its own words, and any other failure in the caller’s', () => {
    expect(takeOfflineFailure(new BothCopiesError(), 'It stays safe.')).toContain('full copy');
    expect(takeOfflineFailure(new Error('down'), 'It stays safe.')).toBe('It stays safe.');
  });
});

describe('everyTab', () => {
  const tabs = [{ id: 'a' }, { id: 'b' }];

  it('answers every tab in order', async () => {
    expect(await everyTab(tabs, async (id) => id)).toEqual(['a', 'b']);
  });

  it.each([
    ['could not be read', () => Promise.reject(new Error('down'))],
    ['is not there', () => Promise.resolve(null)],
  ])('refuses the whole item when one tab %s', async (_why, missing) => {
    await expect(
      everyTab(tabs, (id) => (id === 'b' ? missing() : Promise.resolve(id))),
    ).rejects.toThrow('tab load incomplete');
  });
});
