// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { indexedDbBackend, memoryBackend, OfflineStoreUnavailableError } from './offline-backend';

type Rec = { id: string; n: number };

describe.each([
  ['IndexedDB', () => indexedDbBackend<Rec>({ db: `t-${Math.random()}`, store: 'items' })],
  ['memory', () => memoryBackend<Rec>()],
])('the Offline store in %s', (_name, make) => {
  it('keeps, reads, lists and removes', async () => {
    const store = make();
    await store.put({ id: 'a', n: 1 });
    await store.put({ id: 'b', n: 2 });
    expect(await store.get('a')).toEqual({ id: 'a', n: 1 });
    expect(await store.all()).toHaveLength(2);
    await store.delete('a');
    expect(await store.get('a')).toBeUndefined();
  });
  it('changes one in place, removes it, or leaves it', async () => {
    const store = make();
    await store.put({ id: 'a', n: 1 });
    await store.update('a', (rec) => ({ ...rec!, n: rec!.n + 1 }));
    expect((await store.get('a'))!.n).toBe(2);
    await store.update('a', () => undefined);
    expect((await store.get('a'))!.n).toBe(2);
    await store.update('a', () => 'delete');
    expect(await store.get('a')).toBeUndefined();
  });
  it('passes on what a change throws and keeps the record', async () => {
    const store = make();
    await store.put({ id: 'a', n: 1 });
    await expect(
      store.update('a', () => {
        throw new Error('no');
      }),
    ).rejects.toThrow('no');
    expect((await store.get('a'))!.n).toBe(1);
  });
});

it('gives up on a database another tab holds', async () => {
  const real = indexedDB.open.bind(indexedDB);
  indexedDB.open = (name: string) => {
    const req = real(name, 1);
    queueMicrotask(() => {
      req.onblocked?.({} as IDBVersionChangeEvent);
    });
    return req;
  };
  await expect(indexedDbBackend<Rec>({ db: 'held', store: 's' }).all()).rejects.toBeInstanceOf(
    OfflineStoreUnavailableError,
  );
  indexedDB.open = real;
});
