// The browser's own store, held in memory for a test.
import type { OfflineBackend } from '@liveworkspace/workbench/lib/offline/offline-backend';
import { setKeptBackend, type KeptRecord } from '@/lib/offline/kept';

export function keepInMemory(): Map<string, KeptRecord> {
  const held = new Map<string, KeptRecord>();
  const backend: OfflineBackend<KeptRecord> = {
    get: async (id) => held.get(id),
    put: async (rec) => void held.set(rec.id, structuredClone(rec)),
    delete: async (id) => void held.delete(id),
    all: async () => [...held.values()],
    has: async (id) => held.has(id),
    update: async (id, change) => {
      const next = change(structuredClone(held.get(id)));
      if (next === 'delete') held.delete(id);
      else if (next) held.set(id, structuredClone(next));
    },
  };
  setKeptBackend(backend);
  return held;
}
