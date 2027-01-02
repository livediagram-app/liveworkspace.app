// The browser's own database for what an app keeps Offline: one store, a record an item, keyed by id.
import { INDEXED_DB_PROBE_TIMEOUT_MS } from '@liveworkspace/ui';

/** What a write in place gives back: the record to keep, 'delete', or undefined to leave it as it is. */
export type OfflineRecordChange<Rec> = (rec: Rec | undefined) => Rec | 'delete' | undefined;

export type OfflineBackend<Rec extends { id: string }> = {
  get(id: string): Promise<Rec | undefined>;
  put(rec: Rec): Promise<void>;
  delete(id: string): Promise<void>;
  all(): Promise<Rec[]>;
  /** Whether there is one, without reading it. */
  has(id: string): Promise<boolean>;
  /** Reads and writes in one transaction, so two tabs never write over each other. */
  update(id: string, change: OfflineRecordChange<Rec>): Promise<void>;
};

/** The browser holds the database open elsewhere, or never answered. */
export class OfflineStoreUnavailableError extends Error {
  constructor(reason: 'timeout' | 'blocked') {
    super(`offline store ${reason}`);
    this.name = 'OfflineStoreUnavailableError';
  }
}

function openDb(db: string, store: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
    let settled = false;
    const settle = (finish: () => void) => {
      if (settled) return false;
      settled = true;
      clearTimeout(timer);
      finish();
      return true;
    };
    const giveUp = (reason: 'timeout' | 'blocked') =>
      settle(() => reject(new OfflineStoreUnavailableError(reason)));
    const timer = setTimeout(() => giveUp('timeout'), INDEXED_DB_PROBE_TIMEOUT_MS);
    const req = indexedDB.open(db, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(store))
        req.result.createObjectStore(store, { keyPath: 'id' });
    };
    req.onblocked = () => giveUp('blocked');
    // Opened after it was given up on: closed, so it never blocks the next one.
    req.onsuccess = () => {
      if (!settle(() => resolve(req.result))) req.result.close();
    };
    req.onerror = () => settle(() => reject(req.error ?? new Error('IndexedDB open failed')));
  });
}

export function indexedDbBackend<Rec extends { id: string }>(where: {
  db: string;
  store: string;
}): OfflineBackend<Rec> {
  /** Resolves once the transaction has committed, never on the request alone. */
  async function run<T>(
    mode: IDBTransactionMode,
    op: (store: IDBObjectStore, fail: (err: unknown) => void) => IDBRequest<T>,
  ): Promise<T> {
    const db = await openDb(where.db, where.store);
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(where.store, mode);
        let thrown: { err: unknown } | null = null;
        const req = op(tx.objectStore(where.store), (err) => {
          thrown = { err };
          tx.abort();
        });
        tx.oncomplete = () => resolve(req.result);
        tx.onabort = () =>
          reject(thrown ? thrown.err : (tx.error ?? new Error('IndexedDB transaction aborted')));
      });
    } finally {
      db.close();
    }
  }

  return {
    get: (id) => run('readonly', (s) => s.get(id) as IDBRequest<Rec | undefined>),
    put: async (rec) => void (await run('readwrite', (s) => s.put(rec))),
    delete: async (id) => void (await run('readwrite', (s) => s.delete(id))),
    all: () => run('readonly', (s) => s.getAll() as IDBRequest<Rec[]>),
    has: async (id) => (await run('readonly', (s) => s.count(id))) > 0,
    update: async (id, change) =>
      void (await run('readwrite', (s, fail) => {
        const read = s.get(id) as IDBRequest<Rec | undefined>;
        read.onsuccess = () => {
          try {
            const next = change(read.result);
            if (next === 'delete') s.delete(id);
            else if (next) s.put(next);
          } catch (err) {
            fail(err);
          }
        };
        return read;
      })),
  };
}

/** The same in memory, for tests. */
export function memoryBackend<Rec extends { id: string }>(
  records: readonly Rec[] = [],
): OfflineBackend<Rec> {
  const held = new Map(records.map((rec) => [rec.id, structuredClone(rec)]));
  const read = (id: string) => structuredClone(held.get(id));
  return {
    get: async (id) => read(id),
    put: async (rec) => void held.set(rec.id, structuredClone(rec)),
    delete: async (id) => void held.delete(id),
    all: async () => [...held.keys()].map((id) => read(id)!),
    has: async (id) => held.has(id),
    update: async (id, change) => {
      const next = change(read(id));
      if (next === 'delete') held.delete(id);
      else if (next) held.set(id, structuredClone(next));
    },
  };
}
