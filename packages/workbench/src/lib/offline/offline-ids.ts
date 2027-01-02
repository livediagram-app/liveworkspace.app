// The offline id cache (docs/specs/006 offline-mode.md "Persistence architecture"): a
// cheap "is this document offline?" for the dispatch in lib/api/*. The set of offline ids IS the
// set of record keys, mirrored in memory per browser tab.
//
// Every tab of the same browser shares the one IndexedDB store, so a tab's cache goes stale the
// moment another tab registers or removes an id (Take Offline, Sync Document, a purge). Each change
// is therefore told to the other tabs on a BroadcastChannel and applied there; without it a tab
// kept routing a document's writes to the store it had left. Every editor's one copy,
// bound in each lib/offline/offline-ids.ts.

import { debugLog } from '../debug-log';
import { forgetOldMoves, tellLeftServer, tellStore } from './item-moves';

// One change to the set of offline ids, as broadcast to the other tabs.
export type OfflineIdChange = { kind: 'add' | 'remove'; id: string };

function isIdChange(data: unknown): data is OfflineIdChange {
  if (typeof data !== 'object' || data === null) return false;
  const { kind, id } = data as Record<string, unknown>;
  return (kind === 'add' || kind === 'remove') && typeof id === 'string' && id.length > 0;
}

export type OfflineIdsDeps<Rec extends { id: string }> = {
  /** The channel the tabs of one browser tell each other about offline ids on: the app's offline database's name,
   *  which the Explorer page tells a delete on too (@liveworkspace/sites APP_ITEMS, offlineStore). */
  channel: string;
  /** Every record the store holds. */
  allRecords: () => Promise<Rec[]>;
  /** Whether it holds this one, asked before each save (./item-moves). */
  holds: (id: string) => Promise<boolean>;
  /** Told of the one read of every record per page load, so Offline's list is rebuilt from it. */
  publish: (records: Rec[]) => void;
  /** Whether a failed read means the store would not open in time. */
  isStoreUnavailable: (err: unknown) => boolean;
  /** The product's api warning report. */
  warn: (type: string) => void;
};

export function createOfflineIds<Rec extends { id: string }>(deps: OfflineIdsDeps<Rec>) {
  let idCache: Set<string> | null = null;
  let idCacheLoad: Promise<Set<string>> | null = null;
  // Ids registered before the cache finished loading (a create racing the
  // first lookup). Merged into the cache when it lands and consulted by both
  // checks, so a just-created offline item can never read as "not offline"
  // (a miss would leak its writes to the server; see docs/specs/006 offline-mode.md and the ghost-row
  // bug the meta PUT's create-on-first-write used to turn that into).
  const pendingIds = new Set<string>();
  // Ids another tab removed before this tab's cache finished loading: the load's snapshot of the
  // store may predate the removal, so they are dropped from it when it lands.
  const removedIds = new Set<string>();

  // Set once the store failed to open in time: the rest of the page load answers from the pending set
  // instead of waiting out the limit again on every check (two per document load).
  let storeUnavailable = false;

  async function loadIds(): Promise<Set<string>> {
    idsChannel();
    if (idCache) return idCache;
    if (storeUnavailable) return new Set(pendingIds);
    if (!idCacheLoad) {
      idCacheLoad = deps
        .allRecords()
        .then((recs) => {
          // Read anyway: Offline's list rebuilt from it, once per page load (this-browser.ts).
          deps.publish(recs);
          const ids = new Set([...recs.map((r) => r.id), ...pendingIds]);
          for (const id of removedIds) ids.delete(id);
          removedIds.clear();
          idCache = ids;
          forgetOldMoves();
          return ids;
        })
        .catch((err: unknown) => {
          // No IndexedDB (SSR, private mode) or a transient open failure.
          // Do NOT pin an empty cache: clear the in-flight slot so the next
          // check retries, and answer THIS check from the pending set only.
          // A store that would not open in time is the exception: it is not
          // retried for the rest of the page load (see storeUnavailable).
          idCacheLoad = null;
          if (deps.isStoreUnavailable(err)) {
            storeUnavailable = true;
            console.warn(`[offline-store] unavailable: ${(err as Error).message}`);
            deps.warn('OfflineStore.Unavailable');
          }
          return new Set(pendingIds);
        });
    }
    return idCacheLoad;
  }

  async function isOfflineId(id: string): Promise<boolean> {
    return (await loadIds()).has(id);
  }

  // What this tab believes of the item put right by the store itself, so a save goes where the item is even in a tab no
  // message reached. A store that can't be read leaves it as it was: the save then says so itself.
  async function checkOfflineId(id: string): Promise<void> {
    const believed = await isOfflineId(id);
    if (storeUnavailable) return;
    const held = await deps.holds(id).catch(() => believed);
    if (held === believed) return;
    debugLog('[offline-ids] moved without this tab being told', { here: held });
    applyChange({ kind: held ? 'add' : 'remove', id });
  }
  tellStore({ name: deps.channel, check: checkOfflineId });

  // How many items this browser holds (the local Trash included), off the same cached index: a
  // cheap upper bound that lets a caller (the Inbox's offline read) skip reading every record when there is nothing.
  async function offlineIdCount(): Promise<number> {
    return (await loadIds()).size;
  }

  // Synchronous check off the already-loaded cache, for the `beforeunload`
  // beacon flush, which can't await. Returns false until the cache has loaded
  // (by which point any item being edited has already been through the async
  // path, so its id is cached).
  function isOfflineIdSync(id: string): boolean {
    idsChannel();
    return pendingIds.has(id) || (idCache?.has(id) ?? false);
  }

  // Told whenever an item joins or leaves this browser's store (a create, a sync, Take Offline),
  // in this tab or another: what shows or reads an item's offline-ness follows a conversion without a
  // reload (docs/specs/006 offline-mode.md "Syncing in place").
  const idListeners = new Set<(id: string) => void>();
  function subscribeOfflineIds(listener: (id: string) => void): () => void {
    idListeners.add(listener);
    return () => idListeners.delete(listener);
  }

  function applyChange(change: OfflineIdChange): void {
    if (change.kind === 'add') {
      removedIds.delete(change.id);
      pendingIds.add(change.id);
      idCache?.add(change.id);
      tellLeftServer();
    } else {
      pendingIds.delete(change.id);
      idCache?.delete(change.id);
      if (!idCache) removedIds.add(change.id);
    }
    for (const l of idListeners) l(change.id);
  }

  // ---------------------------------------------------------------------------
  // The other tabs
  // ---------------------------------------------------------------------------

  let channel: BroadcastChannel | null = null;

  // Opened on first use and kept for the page's life: a tab listens from the moment it first asks
  // about an id or changes one, which is before it routes any write. A browser without BroadcastChannel keeps the per-tab behaviour.
  function idsChannel(): BroadcastChannel | null {
    if (channel || typeof BroadcastChannel === 'undefined') return channel;
    channel = new BroadcastChannel(deps.channel);
    channel.onmessage = (event: MessageEvent) => {
      if (!isIdChange(event.data)) return;
      applyChange(event.data);
      debugLog(`[offline-ids] ${event.data.kind} from another tab`);
    };
    // Node (the tests) keeps a process alive on an open channel; a browser has no unref.
    (channel as { unref?: () => void }).unref?.();
    return channel;
  }

  function tell(change: OfflineIdChange): void {
    try {
      idsChannel()?.postMessage(change);
    } catch (err) {
      console.warn('[offline-ids] broadcast failed', err);
    }
  }

  function rememberOfflineId(id: string): void {
    applyChange({ kind: 'add', id });
    tell({ kind: 'add', id });
  }

  function forgetOfflineId(id: string): void {
    applyChange({ kind: 'remove', id });
    tell({ kind: 'remove', id });
  }

  // Test seam: drop the cache and stop listening (each test starts a fresh "tab").
  function resetOfflineIds(): void {
    idCache = null;
    idCacheLoad = null;
    storeUnavailable = false;
    pendingIds.clear();
    removedIds.clear();
    channel?.close();
    channel = null;
  }

  return {
    isOfflineId,
    offlineIdCount,
    isOfflineIdSync,
    subscribeOfflineIds,
    rememberOfflineId,
    forgetOfflineId,
    resetOfflineIds,
  };
}
