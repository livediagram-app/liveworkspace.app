// Offline Mode's store (each product's docs/specs/006-*/offline-mode.md): items saved only in THIS browser, in
// IndexedDB, never to the API. One record per item holds its meta and every tab body inline (offline items load
// whole, with no lazy per-tab fetch). Every editor's lib/offline/offline-store.ts binds this once with its record
// shape, its IndexedDB backend (whose database and store names stay the product's own), its id cache and its
// item projections, and keeps its own extra writes (components, item types) beside it. The last edits as the page goes
// are kept beside the record until a write lands (./unsaved-edits).
import {
  dropThisBrowserPress,
  keepThisBrowserPress,
} from '@liveworkspace/explorer/this-browser-pressed';
import { ontoStoredTab } from './edit-rule';
import { noteMoved } from './item-moves';
import { isLeaving, onLeaving } from './leaving';
import {
  createUnsavedEdits,
  type OfflineMetaPatch,
  type UnsavedChange,
  type UnsavedConfig,
} from './unsaved-edits';

// The record fields the shared operations read.
export type OfflineRecordBase<Tab> = {
  id: string;
  tabs: Tab[];
  savedAt: number;
  trashedAt?: number;
};

export type OfflineChange<Rec> = (rec: Rec | undefined) => Rec | 'delete' | undefined;

export type OfflineStoreBackend<Rec> = {
  get(id: string): Promise<Rec | undefined>;
  put(rec: Rec): Promise<void>;
  delete(id: string): Promise<void>;
  all(): Promise<Rec[]>;
  // The read and the write in ONE transaction, so another browser tab's write cannot land between them and be
  // overwritten (two transactions let it: the write chain only orders this tab).
  update(id: string, change: OfflineChange<Rec>): Promise<void>;
};

// Sync Canvas's last step: what offlineDeleteIfUnchanged found.
export type OfflineDeleteOutcome<Rec> =
  { outcome: 'deleted' | 'changed'; rec: Rec } | { outcome: 'missing' };

export type OfflineStoreConfig<Rec, Tab, Item, Summary> = {
  backend: () => OfflineStoreBackend<Rec>;
  rememberId: (id: string) => void;
  forgetId: (id: string) => void;
  isOfflineIdSync: (id: string) => boolean;
  // Offline's list (each editor's this-browser.ts) hears what every write left.
  noteThisBrowser: (id: string, after: Rec | 'delete' | undefined) => void;
  toItem: (rec: Rec) => Item;
  toSummary: (rec: Rec) => Summary;
  // A tab as the stored one migrates on read (retired schemes, retired fields).
  migrateTab: (tab: Tab) => Tab;
  // The local twin of the api's 410, for a trashed record.
  trashedError: (id: string) => Error;
  // A write whose record is gone while this tab still lists the id.
  missingError: (id: string) => Error;
  // How a tab, a delete and a metadata save go into the record, and where the last edits are kept as the page goes.
  unsaved: UnsavedConfig<Rec, Tab>;
  // Files a tab names that are stored apart from it (a photo's pixels). `onTheWay`: some are not stored yet, so the
  // tab may not go into the record before them. `missing`: asked at the next read, null when every file a tab names is
  // here, else how the tab goes in without them (null for not at all).
  files?: {
    onTheWay: (tab: Tab) => boolean;
    missing: (
      tab: Tab,
      stored: Tab | undefined,
    ) => Promise<((tab: Tab, stored: Tab | undefined) => Tab | null) | null>;
  };
  // How the product's own writes kept as the page goes (`park`) go into the record; loaded only when there are some.
  // Undefined when none is wanted any more.
  restoreExtra?: () => Promise<(rec: Rec, extra: unknown) => Rec | undefined>;
};

// ---------------------------------------------------------------------------
// Pure transforms (no IndexedDB involved)
// ---------------------------------------------------------------------------

// A tab's summary row, under the product's name for the item's id (`documentId`, `designId`, `projectId`).
export function tabToSummaryFor<IdKey extends string>(idKey: IdKey) {
  return <Summary>(
    tab: { id: string; name: string; folder?: string; folderColor?: string },
    itemId: string,
    orderIndex: number,
    at: number,
  ): Summary => {
    const summary = {
      id: tab.id,
      [idKey]: itemId,
      name: tab.name,
      orderIndex,
      updatedAt: at,
    } as Record<string, unknown>;
    if (tab.folder !== undefined) summary.folder = tab.folder;
    if (tab.folderColor !== undefined) summary.folderColor = tab.folderColor;
    return summary as Summary;
  };
}

// Apply a meta change (rename + tab order/folder, and a deck where the product keeps one) to a record, returning a
// new record. Mirrors the api's meta save: `tabs` (when given) reorders the existing tab bodies by id and refreshes
// each tab's folder and its colour (a colour left out keeps the stored one). A deck absent leaves the stored one alone; null clears it, the server PUT's contract.
export function applyMeta<
  Tab extends { id: string; folder?: string; folderColor?: string },
  Rec extends OfflineRecordBase<Tab> & { name: string },
>(
  rec: Rec,
  patch: {
    name?: string;
    tabs?: { id: string; folder?: string; folderColor?: string | null }[];
    presentation?: string | null;
  },
  at: number,
): Rec {
  let tabs = rec.tabs;
  if (patch.tabs) {
    const byId = new Map(rec.tabs.map((t) => [t.id, t] as const));
    tabs = patch.tabs
      .map((entry) => {
        const tab = byId.get(entry.id);
        if (!tab) return null;
        const folderColor =
          entry.folderColor === undefined ? tab.folderColor : entry.folderColor || undefined;
        return entry.folder === (tab.folder ?? undefined) && folderColor === tab.folderColor
          ? tab
          : { ...tab, folder: entry.folder, folderColor };
      })
      .filter((t): t is Tab => t !== null);
    // A tab the list leaves out was made in another browser tab this one has not read: kept, after the listed ones,
    // as the api keeps its row. Only deleteTab removes one.
    const listed = new Set(patch.tabs.map((entry) => entry.id));
    tabs = [...tabs, ...rec.tabs.filter((t) => !listed.has(t.id))];
  }
  return {
    ...rec,
    name: patch.name ?? rec.name,
    tabs,
    ...(patch.presentation !== undefined ? { presentation: patch.presentation } : {}),
    savedAt: at,
  };
}

// Upsert one tab body into a record (the autosave path). A new tab id is appended; an existing one is replaced in
// place, preserving order. `stamp` stamps the tab kind where the product has kinds, for the same reason the cloud
// path stamps it: both stores must agree on what a tab IS.
export function upsertTabWith<Tab extends { id: string }, Rec extends OfflineRecordBase<Tab>>(
  rec: Rec,
  tab: Tab,
  at: number,
  stamp: (tab: Tab) => Tab = (t) => t,
): Rec {
  const stamped = stamp(tab);
  const i = rec.tabs.findIndex((t) => t.id === stamped.id);
  const tabs =
    i === -1 ? [...rec.tabs, stamped] : rec.tabs.map((t) => (t.id === stamped.id ? stamped : t));
  return { ...rec, tabs, savedAt: at };
}

export function removeTab<Tab extends { id: string }, Rec extends OfflineRecordBase<Tab>>(
  rec: Rec,
  tabId: string,
  at: number,
): Rec {
  return { ...rec, tabs: rec.tabs.filter((t) => t.id !== tabId), savedAt: at };
}

// ---------------------------------------------------------------------------
// The operations: the local mirror of the item/tab api surface
// ---------------------------------------------------------------------------

export function createOfflineStore<
  Tab extends { id: string },
  Rec extends OfflineRecordBase<Tab> & { name: string },
  Item,
  Summary,
>(config: OfflineStoreConfig<Rec, Tab, Item, Summary>) {
  const { backend } = config;
  const unsaved = createUnsavedEdits<Tab, Rec>(config.unsaved);
  // The tabs whose stored copy is what this browser tab last put there, and the record's save time that was true at: one
  // that moved on was written by another tab since.
  const ownCopies = new Map<string, { at: number; tabs: Set<string> }>();

  // Every mutation rewrites the WHOLE record after reading it, so two concurrent ops (two tab autosaves, or a tab
  // save racing a rename) could each read the same snapshot and the later put would silently drop the earlier
  // write. One chain serialises all read-modify-write ops in this browser tab; each is one IndexedDB transaction,
  // so queueing adds no perceptible latency. The read and the write share that transaction (updateRecord), which
  // is what keeps ANOTHER tab's write from landing between them.
  let writeChain: Promise<unknown> = Promise.resolve();

  // A record the editor may still write: present, and not in the local Trash (an editor left open on a binned item
  // must not keep changing it).
  const writable = (rec: Rec | undefined): rec is Rec =>
    rec !== undefined && rec.trashedAt === undefined;

  function serializeOfflineWrite<T>(op: () => Promise<T>): Promise<T> {
    const next = writeChain.then(op, op);
    writeChain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  // Read-modify-write one record in a single transaction. Callers run it inside serializeOfflineWrite.
  function offlineUpdateRecord(id: string, change: OfflineChange<Rec>): Promise<void> {
    // What the change left, for Offline's list.
    let after: ReturnType<OfflineChange<Rec>>;
    let before: Rec | undefined;
    return backend()
      .update(id, (rec) => (after = change((before = rec))))
      .then(() => {
        if (after && after !== 'delete') {
          unsaved.noteWrite(before, after);
          const own = ownCopies.get(id);
          if (own && own.at !== before?.savedAt) own.tabs.clear();
          if (own) own.at = after.savedAt;
        }
        config.noteThisBrowser(id, after);
      });
  }

  // The editor's writes to a live record: `change` runs on it when it is writable. A missing record is a no-op
  // when this tab has already forgotten the id (a queued autosave landing after this tab's own Sync Canvas), and
  // the product's missing error when the id is still listed: the id is forgotten first, so the autosave shows the
  // failure instead of "Saved" and its retry routes where the item now is.
  async function writeLive(id: string, change: (rec: Rec) => Rec): Promise<void> {
    await serializeOfflineWrite(async () => {
      let missing = false;
      await offlineUpdateRecord(id, (rec) => {
        missing = rec === undefined;
        if (!writable(rec)) return undefined;
        const next = change(rec);
        // Two writes in one millisecond, from two tabs, are two save times: a sync and another tab tell by it that
        // something was written.
        return next.savedAt > rec.savedAt ? next : { ...next, savedAt: rec.savedAt + 1 };
      });
      if (missing && config.isOfflineIdSync(id)) {
        config.forgetId(id);
        console.warn('[offline-store] write-to-missing-record, id forgotten');
        throw config.missingError(id);
      }
    });
  }

  // The last edits a closing page left go into the record before anything reads it. Nothing is asked of IndexedDB
  // when there are none. A binned item keeps them for its restore; one that has gone takes them with it.
  async function putBackUnsaved(id: string): Promise<void> {
    if (!unsaved.has(id)) return;
    await serializeOfflineWrite(async () => {
      for (const { key, entry } of unsaved.entries(id)) {
        const without = new Map<string, (tab: Tab, stored: Tab | undefined) => Tab | null>();
        let later = false;
        if (config.files) {
          const rec = await backend().get(id);
          for (const kept of entry.tabs) {
            const stored = rec?.tabs.find((t) => t.id === kept.id);
            const next = rec && unsaved.restore(rec, { ...entry, tabs: [kept], gone: [] });
            const tab = next?.tabs.find((t) => t.id === kept.id);
            const missing = tab && tab !== stored ? await config.files.missing(tab, stored) : null;
            if (!tab || !missing) continue;
            // Still being stored by this window: it waits for the next read.
            if (config.files.onTheWay(tab)) {
              later = true;
              without.set(kept.id, () => null);
            } else {
              without.set(kept.id, missing);
              console.warn(
                '[offline-store] last edit left out: its files never reached this browser',
                { all: missing(tab, stored) === null },
              );
            }
          }
        }
        const extra = entry.extra === undefined ? undefined : await config.restoreExtra?.();
        let binned = false;
        await offlineUpdateRecord(id, (rec) => {
          binned = rec?.trashedAt !== undefined;
          if (!writable(rec)) return undefined;
          const next = unsaved.restore(rec, entry, (t, stored) => {
            const fit = without.get(t.id);
            return fit ? fit(t, stored) : t;
          });
          return extra?.(next ?? rec, entry.extra) ?? next;
        });
        if (!binned && !later) unsaved.dropKey(key);
      }
    });
  }

  // Before a read: the read goes on whatever comes of it, and the entry waits for the next one.
  const settleUnsaved = (id: string): Promise<void> =>
    putBackUnsaved(id).catch((err: unknown) => {
      console.warn('[offline-store] last edits not put back', { error: String(err) });
    });

  // One tab into the record. Where another tab of this browser saved it since this one read it, only what changed here
  // goes in, over what is stored (offline-mode.md "Two tabs of one browser"): put in whole, this tab's older copy went
  // over the other's work.
  async function putTab(
    id: string,
    tab: Tab,
    base: Tab | undefined,
    now: number,
    apart = false,
  ): Promise<void> {
    const own = ownCopies.get(id) ?? { at: -1, tabs: new Set<string>() };
    ownCopies.set(id, own);
    let whole = true;
    await writeLive(id, (rec) => {
      const stored = rec.tabs.find((t) => t.id === tab.id);
      whole = true;
      if (!stored || !base || (own.at === rec.savedAt && own.tabs.has(tab.id)))
        return config.unsaved.upsertTab(rec, tab, now);
      const there = config.migrateTab(stored);
      whole = JSON.stringify(there) === JSON.stringify(base);
      const next = whole ? tab : (ontoStoredTab(there, tab, base) ?? tab);
      return config.unsaved.upsertTab(rec, next, now);
    });
    if (whole && !apart) own.tabs.add(tab.id);
  }

  /** One tab's save (the autosave's). `base`: the tab as this browser tab last had it saved, which is what it changed it
   *  from; left out for a tab nobody else can have written. `apart`: what is put there is not what the screen shows. */
  async function saveTab(
    id: string,
    tab: Tab,
    now: number,
    base?: Tab,
    { apart }: { apart: boolean } = { apart: false },
  ): Promise<void> {
    await unsaved.track(id, { tabs: [tab] }, now, () => putTab(id, tab, base, now, apart));
    // What this page kept as it seemed to go ("Leave site?" answered with Stay) is older than this.
    unsaved.dropMineBefore(id, now);
  }

  async function saveMeta<Patch extends OfflineMetaPatch>(
    id: string,
    patch: Patch,
    now: number,
  ): Promise<void> {
    await unsaved.track(id, { meta: patch }, now, () =>
      writeLive(id, (rec) => config.unsaved.applyMeta(rec, patch, now)),
    );
  }

  /** What is unsaved as the page goes: kept at once, then written as any save, which a closing page may not live to
   *  see land. Never awaited, never throws. `bases`: the tabs as last saved from here. */
  function flush(
    id: string,
    change: UnsavedChange<Tab>,
    now: number,
    bases: readonly Tab[] = [],
  ): void {
    const kept = unsaved.keep(id, change, now);
    // A tab whose files are still on their way is not written before them: the next read puts it back once they are in.
    const waits = new Set(kept ? change.tabs?.filter((t) => config.files?.onTheWay(t)) : []);
    const writes = [
      ...(change.tabs ?? [])
        .filter((t) => !waits.has(t))
        .map((t) =>
          unsaved.track(id, { tabs: [t] }, now, () =>
            putTab(
              id,
              t,
              bases.find((b) => b.id === t.id),
              now,
            ),
          ),
        ),
      ...(change.deletedIds ?? []).map((tabId) => deleteTab(id, tabId, now)),
      ...(change.meta ? [saveMeta(id, change.meta, now)] : []),
    ];
    void Promise.all(writes).then(
      () => {
        if (kept && waits.size === 0) unsaved.dropKey(kept);
      },
      (err: unknown) => console.warn('[offline-store] last edits not saved', String(err)),
    );
  }

  // The parts of items on their way, as kept by the page's going: each item's one entry.
  const parkedParts = new Map<string, () => void>();

  function parkParts(id: string): void {
    parkedParts.get(id)?.();
    parkedParts.delete(id);
    const sent = unsaved.partsOnTheWay(id);
    const key = sent && unsaved.keep(id, { parts: sent.parts }, sent.at);
    if (key) parkedParts.set(id, () => unsaved.dropKey(key));
  }
  onLeaving(() => unsaved.onTheWayIds().forEach(parkParts));

  /** One of the product's own parts, written whole: a deliberate press (a style, a setting, a component), so it goes at
   *  once. Kept while the page is going until it has landed, as the last edits are. */
  async function savePart(id: string, name: string, value: unknown, now: number): Promise<void> {
    const write = unsaved.track(id, { parts: { [name]: value } }, now, async () => {
      await writeLive(id, (rec) => config.unsaved.parts!.write(rec, name, value, now));
      unsaved.notePart(id, name, value, now);
    });
    if (isLeaving()) parkParts(id);
    try {
      await write;
    } finally {
      if (parkedParts.has(id)) parkParts(id);
    }
  }

  /** Keeps the product's own writes that are on their way, as the page goes; answers how to drop them once they have
   *  landed. The writes themselves go on as they were. */
  function park(id: string, extra: unknown, now: number): () => void {
    const key = unsaved.keep(id, { extra }, now);
    return () => {
      if (key) unsaved.dropKey(key);
    };
  }

  // Live records only: a trashed one waits in the local Trash.
  async function listItems(): Promise<Summary[]> {
    const left = unsaved.itemIds();
    for (const id of left) await settleUnsaved(id);
    const recs = await backend().all();
    // What an item deleted elsewhere left behind.
    for (const id of left) if (!recs.some((r) => r.id === id)) unsaved.drop(id);
    return recs.filter((r) => r.trashedAt === undefined).map(config.toSummary);
  }

  // A trashed record reads as the deleted state, the local twin of the api's 410.
  async function loadItem(id: string): Promise<Item | null> {
    await settleUnsaved(id);
    const rec = await backend().get(id);
    if (rec?.trashedAt !== undefined) throw config.trashedError(id);
    if (rec) unsaved.noteRecord(rec);
    return rec ? config.toItem(rec) : null;
  }

  // The offline twin of the api's rowToTab: an item kept in this browser can still be on a retired scheme or carry
  // retired element fields.
  async function loadTab(id: string, tabId: string): Promise<Tab | null> {
    await settleUnsaved(id);
    const rec = await backend().get(id);
    const tab = rec?.tabs.find((t) => t.id === tabId) ?? null;
    if (rec && tab) unsaved.noteTab(rec, tab);
    return tab ? config.migrateTab(tab) : null;
  }

  // A whole record replaces whatever was unsaved under its id, and a delete of the one before it.
  async function putRecord(rec: Rec): Promise<void> {
    await backend().put(rec);
    ownCopies.delete(rec.id);
    unsaved.drop(rec.id);
    dropThisBrowserPress(config.unsaved.store, rec.id);
    unsaved.noteRecord(rec, true);
    config.rememberId(rec.id);
    config.noteThisBrowser(rec.id, rec);
  }

  // A new record, kept and listed; answers it as the editor hydrates it.
  async function createRecord(rec: Rec): Promise<Item> {
    await putRecord(rec);
    return config.toItem(rec);
  }

  // No create-on-missing: a save must never resurrect a deleted item. A pending debounced autosave can land AFTER
  // a sync-to-cloud deleted the record; recreating it here would shadow the freshly-synced cloud copy behind a
  // one-tab offline ghost. Records are only ever created by createRecord / offlinePutRecord.
  async function deleteTab(id: string, tabId: string, now: number): Promise<void> {
    await writeLive(id, (rec) => removeTab(rec, tabId, now));
  }

  // Serialized with the tab / meta writes so a queued save can't interleave with (or observe a half-applied)
  // delete.
  async function deleteItem(id: string): Promise<void> {
    // Pressed: finished by the next Explorer to list it if this page closes first.
    const done = keepThisBrowserPress(config.unsaved.store, id, {
      gone: true,
      at: Date.now(),
    });
    await serializeOfflineWrite(async () => {
      await backend().delete(id);
      unsaved.drop(id);
      config.forgetId(id);
      config.noteThisBrowser(id, 'delete');
    }).finally(done);
  }

  // Sync Canvas's last step: remove the record only if it still matches what was uploaded, judged and done in one
  // transaction so no write (from this tab or another) can land between the check and the delete. Answers what it
  // found: `deleted` (with the record as it was), `changed` (with the record as it is now) or `missing`.
  async function offlineDeleteIfUnchanged(
    id: string,
    unchanged: (rec: Rec) => boolean,
  ): Promise<OfflineDeleteOutcome<Rec>> {
    // Another window may have closed on an edit since the upload was read: then the record differs, and is sent again.
    await settleUnsaved(id);
    const found = await deleteUnlessChanged(id, unchanged);
    if (found.outcome === 'changed') return found;
    // Said before anything else: a tab closing from here on sends its last edit to the server.
    if (found.outcome === 'deleted') noteMoved(id, 'server');
    config.forgetId(id);
    // One that closed just before it could be told left its edit for a record that has gone: back with it, and again.
    if (found.outcome === 'deleted' && unsaved.has(id)) {
      await backend().put(found.rec);
      noteMoved(id, 'here');
      config.rememberId(id);
      await settleUnsaved(id);
      const again = await deleteUnlessChanged(id, unchanged);
      if (again.outcome === 'changed') return again;
      noteMoved(id, 'server');
      config.forgetId(id);
    }
    unsaved.drop(id);
    ownCopies.delete(id);
    return found;
  }

  function deleteUnlessChanged(
    id: string,
    unchanged: (rec: Rec) => boolean,
  ): Promise<OfflineDeleteOutcome<Rec>> {
    return serializeOfflineWrite(async () => {
      let found = { outcome: 'missing' } as OfflineDeleteOutcome<Rec>;
      await offlineUpdateRecord(id, (rec) => {
        if (!rec) return undefined;
        const same = unchanged(rec);
        found = { outcome: same ? 'deleted' : 'changed', rec };
        return same ? 'delete' : undefined;
      });
      return found;
    });
  }

  // The raw record: the Offline to Cloud conversion uploads the whole item, and "take offline" seeds one.
  async function offlineGetRecord(id: string): Promise<Rec | null> {
    await settleUnsaved(id);
    return (await backend().get(id)) ?? null;
  }

  return {
    serializeOfflineWrite,
    offlineUpdateRecord,
    writeLive,
    saveTab,
    saveMeta,
    flush,
    park,
    savePart,
    listItems,
    loadItem,
    loadTab,
    createRecord,
    deleteTab,
    deleteItem,
    offlineDeleteIfUnchanged,
    offlineGetRecord,
    offlinePutRecord: putRecord,
  };
}
