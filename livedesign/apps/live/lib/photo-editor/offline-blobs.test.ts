import { beforeEach, expect, it, vi } from 'vitest';

// docs/specs/031-photo/photo-store.md "Offline Mode designs": the browser's store, over a stand-in with what it uses.
type FakeDb = {
  closed: boolean;
  onclose?: () => void;
  onversionchange?: () => void;
  close(): void;
};
const records = new Map<string, unknown>();
let opened: FakeDb[] = [];

const request = <T>(result: T) => ({ result });
beforeEach(() => {
  records.clear();
  opened = [];
  vi.resetModules();
  vi.stubGlobal('indexedDB', {
    open: () => {
      const db = {
        closed: false,
        close() {
          this.closed = true;
        },
        transaction() {
          if (this.closed) throw new DOMException('The database connection is closing.');
          const tx: { oncomplete?: () => void; objectStore: () => unknown } = {
            objectStore: () => ({
              put: (value: unknown, id: string) => request(records.set(id, value)),
              get: (id: string) => request(records.get(id)),
              getKey: (id: string) => request(records.has(id) ? id : undefined),
            }),
          };
          queueMicrotask(() => tx.oncomplete?.());
          return tx;
        },
      };
      opened.push(db);
      const req: { result: FakeDb; onsuccess?: () => void } = { result: db };
      queueMicrotask(() => req.onsuccess?.());
      return req;
    },
  });
});

const entry = { id: 'a', type: 'image/png' as const, bytes: new Uint8Array([1, 2]) };

it.each(['onclose', 'onversionchange'] as const)(
  'opens again after the connection goes (%s)',
  async (event) => {
    const { offlineBlobsHeld, offlineGetBlob, offlinePutBlobs } = await import('./offline-blobs');
    await offlinePutBlobs([entry]);
    expect(opened).toHaveLength(1);
    opened[0]!.closed = true;
    opened[0]![event]!();
    expect(await offlineBlobsHeld(['a', 'b'])).toEqual(new Set(['a']));
    expect((await offlineGetBlob('a'))?.size).toBe(2);
    expect(opened).toHaveLength(2);
  },
);
