// The last edits of an Offline item as the page goes (each product's docs/specs/006-*/offline-mode.md "The last edits
// as the page goes"). An IndexedDB write needs several events to land (open, read, write, commit), and a closing page
// gets none, so the unload flush first writes what is unsaved to localStorage, which is done when the call returns.
// The next read of the item puts it into the record, and only where the record still holds what the edit was made over:
// each tab, tab delete, name, tab order, deck and part of the product's own is judged alone, by content, so a copy
// saved since (by another window, or by the flush's own write landing after all) is never overwritten. Only what
// changed is kept, since an Offline tab carries its pictures inside it.
import { unsavedEditsKey } from '@liveworkspace/explorer/this-browser-pressed';
import { debugLog } from '../debug-log';
import { readLocalStorageSafe, removeLocalStorageSafe, safeJson } from '../local-storage-safe';

/** The longest entry kept, in characters. Browsers allow about 5 million for a whole site, settings included. Safe
 *  range: 500,000 to 3,000,000. */
export const UNSAVED_EDIT_MAX_CHARS = 2_000_000;

type TabLike = { id: string };
type RecordLike = {
  id: string;
  name: string;
  tabs: readonly TabLike[];
  savedAt: number;
  trashedAt?: number;
};
type Arrangement = ({ id: string } & Record<string, unknown>)[];

export type OfflineMetaPatch = {
  name?: string;
  tabs?: { id: string; folder?: string; folderColor?: string | null }[];
  presentation?: string | null;
};

/** What a flush has unsaved: the changed tabs, the deleted ones, and the item's own fields. */
export type UnsavedChange<Tab> = {
  tabs?: Tab[];
  deletedIds?: string[];
  meta?: OfflineMetaPatch;
  // Writes the product makes to its own parts of the record (liveplanner's cards and sheets), judged by the product.
  extra?: unknown;
  // Parts of the record the product writes whole, each on its own (a component's main, a setting), by name.
  parts?: Record<string, unknown>;
};

// A tab as kept: its keys in order, the values that changed, and its elements with each unchanged one as its id.
// `over`: the content it was made over, by hash ('' for no such tab yet); null when this window never read the tab.
type KeptTab = {
  id: string;
  is: string;
  over: string[] | null;
  keys: string[];
  set: Record<string, unknown>;
  elements?: unknown[];
  // What each field and each element changed or removed here was made over, by hash, beside `elements`: where another window
  // saved the tab since, those it left alone still take the edit. An entry of the version before has none.
  was?: { fields: Record<string, string[]>; elements: Record<string, string[]> };
};
export type UnsavedEntry = {
  v: 1;
  at: number;
  // The record's save times this window knew: what judges a tab it never read.
  seen: number[];
  tabs: KeptTab[];
  gone: { id: string; over: string[] | null }[];
  name?: { to: string; over: string[] };
  deck?: { to: string | null; over: string[] };
  order?: { to: NonNullable<OfflineMetaPatch['tabs']>; over: Arrangement[] };
  extra?: unknown;
  // `is`: the part's content once put in, as the product stores it.
  parts?: Record<string, { to?: unknown; is: string; over: string[] }>;
};

/** A value's content as a short text: equal for equal JSON. 53 bits and the length, no secret kept safe by it. */
export function contentHash(value: unknown): string {
  const text = JSON.stringify(value) ?? '';
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${text.length.toString(36)}.${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`;
}

const same = (a: unknown, b: unknown): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

const idOf = (el: unknown): string | null => {
  const id = (el as { id?: unknown } | null)?.id;
  return typeof id === 'string' ? id : null;
};

// A tab's elements by id, or null where an id is missing or used twice (kept whole then).
function elementsById(tab: TabLike | undefined): Map<string, unknown> | null {
  const elements = (tab as { elements?: unknown } | undefined)?.elements;
  if (!Array.isArray(elements)) return null;
  const byId = new Map<string, unknown>();
  for (const el of elements) {
    const id = idOf(el);
    if (id === null || byId.has(id)) return null;
    byId.set(id, el);
  }
  return byId;
}

/** `tab` against every copy it may be put over: what is the same in all of them is left out. */
export function keepTab(tab: TabLike, bases: readonly (TabLike | null)[] | null): KeptTab {
  const values = JSON.parse(JSON.stringify(tab)) as Record<string, unknown>;
  const whole: KeptTab = {
    id: tab.id,
    is: contentHash(tab),
    over: bases && bases.map((b) => (b ? contentHash(b) : '')),
    keys: Object.keys(values),
    set: values,
  };
  if (!bases || bases.length === 0 || bases.some((b) => b === null)) return whole;
  const held = bases as (TabLike & Record<string, unknown>)[];
  const now = tab as TabLike & Record<string, unknown>;
  const set: Record<string, unknown> = {};
  let elements: unknown[] | undefined;
  for (const key of whole.keys) {
    if (key === 'elements') {
      const mine = elementsById(tab);
      const theirs = held.map(elementsById);
      if (mine && theirs.every((m) => m !== null)) {
        elements = [...mine].map(([id, el]) =>
          theirs.every((m) => m.has(id) && same(m.get(id), el)) ? id : el,
        );
        continue;
      }
    }
    if (!held.every((b) => same(b[key], now[key]))) set[key] = values[key];
  }
  if (!elements) return { ...whole, set };
  const unchanged = new Set(elements.filter((el) => typeof el === 'string'));
  const was: NonNullable<KeptTab['was']> = { fields: {}, elements: {} };
  for (const key of new Set([...Object.keys(set), ...held.flatMap((b) => Object.keys(b))]))
    if (key in set || !(key in values)) was.fields[key] = held.map((b) => contentHash(b[key]));
  for (const base of held)
    for (const [id, el] of elementsById(base)!)
      if (!unchanged.has(id)) (was.elements[id] ??= []).push(contentHash(el));
  return { ...whole, set, elements, was };
}

// A kept tab put onto a copy another window saved since: what was added, changed or removed here goes in where that
// window left it alone, and everything else is as stored. Null where the entry does not say what it was made over.
function ontoSaved(kept: KeptTab, stored: TabLike | undefined): TabLike | null {
  const { elements, was } = kept;
  const theirs = elementsById(stored);
  if (!stored || !elements || !was || !theirs) return null;
  const now = stored as TabLike & Record<string, unknown>;
  const mine = new Map(elements.flatMap((el) => (typeof el === 'string' ? [] : [[idOf(el)!, el]])));
  const out: Record<string, unknown> = { ...now };
  for (const [key, over] of Object.entries(was.fields)) {
    if (!over.includes(contentHash(now[key]))) continue;
    if (key in kept.set) out[key] = kept.set[key];
    else delete out[key];
  }
  out.elements = [
    ...[...theirs].flatMap(([id, el]) => {
      if (!was.elements[id]?.includes(contentHash(el))) return [el];
      return mine.has(id) ? [mine.get(id)] : [];
    }),
    // Added here. One changed here and removed there stays removed, as between two people.
    ...[...mine].flatMap(([id, el]) => (theirs.has(id) || id in was.elements ? [] : [el])),
  ];
  return out as TabLike;
}

function restoredTab(kept: KeptTab, stored: TabLike | undefined): TabLike {
  const was = (stored ?? {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of kept.keys) {
    if (key in kept.set) out[key] = kept.set[key];
    else if (key === 'elements' && kept.elements) {
      const byId = elementsById(stored);
      out[key] = kept.elements.map((el) => (typeof el === 'string' ? byId?.get(el) : el));
    } else out[key] = was[key];
  }
  return out as TabLike;
}

const common = (list: Arrangement, other: Arrangement): Arrangement => {
  const ids = new Set(other.map((t) => t.id));
  return list.filter((t) => ids.has(t.id));
};

export type UnsavedConfig<Rec, Tab> = {
  // The app's offline database's name: its entries' prefix in localStorage.
  store: string;
  // What a tab's metadata save carries beside its id, as the record holds it.
  metaTabKeys?: readonly string[];
  upsertTab: (rec: Rec, tab: Tab, at: number) => Rec;
  removeTab: (rec: Rec, tabId: string, at: number) => Rec;
  applyMeta: (rec: Rec, patch: OfflineMetaPatch, at: number) => Rec;
  // The product's own parts of a record (`savePart`), each read and written by its name.
  parts?: {
    read: (rec: Rec, name: string) => unknown;
    write: (rec: Rec, name: string, value: unknown, at: number) => Rec;
  };
};

// What this window knows an item's record to hold: what it read, and what it wrote.
type Held<Tab, Rec> = {
  // null: a tab the record has whose content this window never read.
  tabs: Map<string, Tab | null>;
  name: string;
  deck: string;
  order: Arrangement;
  savedAt: number;
  // The rest of the record, its tabs left out, where the product has parts of its own.
  bare: Rec | null;
};

// The items whose record is followed at once: the open one, and those just made or left.
const HELD_ITEMS = 4;

export function createUnsavedEdits<Tab extends TabLike, Rec extends RecordLike & { tabs: Tab[] }>(
  config: UnsavedConfig<Rec, Tab>,
) {
  const prefix = unsavedEditsKey(config.store);
  const metaKeys = config.metaTabKeys ?? ['folder', 'folderColor'];
  const held = new Map<string, Held<Tab, Rec>>();
  // Writes this window has sent and not heard land: the record may hold any of them.
  const onTheWay = new Map<string, Set<UnsavedChange<Tab> & { at: number }>>();
  // This window's own entries, dropped once a write of its own has landed.
  const mine = new Map<string, Set<string>>();

  const arrangement = (tabs: readonly TabLike[]): Arrangement =>
    tabs.map((t) => {
      const out: Arrangement[number] = { id: t.id };
      for (const key of metaKeys) {
        const value = (t as Record<string, unknown>)[key];
        if (value !== undefined && value !== null && value !== '') out[key] = value;
      }
      return out;
    });
  const deckOf = (value: unknown) => contentHash(value ?? null);
  // A tab as the store writes it (its kind stamped), which is what is read back.
  const asStored = (tab: Tab): Tab =>
    config.upsertTab({ id: '', name: '', tabs: [] as Tab[], savedAt: 0 } as unknown as Rec, tab, 0)
      .tabs[0]!;

  /** The record as read whole: its tabs' content too with `whole` (one this window made or put there itself). */
  function noteRecord(rec: Rec, whole = false): void {
    const was = held.get(rec.id);
    held.delete(rec.id);
    held.set(rec.id, {
      tabs: new Map(
        (rec.tabs as Tab[]).map((t) => [t.id, whole ? t : (was?.tabs.get(t.id) ?? null)]),
      ),
      name: rec.name,
      deck: deckOf((rec as { presentation?: unknown }).presentation),
      order: arrangement(rec.tabs),
      savedAt: rec.savedAt,
      bare: config.parts ? { ...rec, tabs: [] } : null,
    });
    while (held.size > HELD_ITEMS) held.delete(held.keys().next().value!);
  }

  function noteTab(rec: Rec, tab: Tab): void {
    if (!held.has(rec.id)) noteRecord(rec);
    held.get(rec.id)!.tabs.set(tab.id, tab);
  }

  /** What a write of this window left: only what it changed itself, never another window's change it read past. */
  function noteWrite(before: Rec | undefined, after: Rec): void {
    const h = held.get(after.id);
    if (!h || !before) return;
    for (const t of after.tabs) if (!before.tabs.includes(t)) h.tabs.set(t.id, t);
    const left = new Set(after.tabs.map((t) => t.id));
    for (const t of before.tabs) if (!left.has(t.id)) h.tabs.delete(t.id);
    if (after.name !== before.name) h.name = after.name;
    const deck = (after as { presentation?: unknown }).presentation;
    if (deck !== (before as { presentation?: unknown }).presentation) h.deck = deckOf(deck);
    const order = arrangement(after.tabs);
    if (!same(order, arrangement(before.tabs))) h.order = order;
    h.savedAt = after.savedAt;
  }

  /** This window's write of one part landed: never another window's change to another part. */
  function notePart(id: string, name: string, value: unknown, at: number): void {
    const h = held.get(id);
    if (h?.bare && config.parts) h.bare = config.parts.write(h.bare, name, value, at);
  }

  /** The parts whose writes are on their way, as last chosen, and when; null for none. */
  function partsOnTheWay(id: string): { parts: Record<string, unknown>; at: number } | null {
    const sent = [...(onTheWay.get(id) ?? [])].filter((s) => s.parts);
    if (sent.length === 0) return null;
    return {
      parts: Object.assign({}, ...sent.map((s) => s.parts)) as Record<string, unknown>,
      at: Math.max(...sent.map((s) => s.at)),
    };
  }

  /** Runs a write of this window's, known to be on its way until it answers. */
  async function track<T>(
    id: string,
    change: UnsavedChange<Tab>,
    at: number,
    run: () => Promise<T>,
  ) {
    const sent = { ...change, at };
    const all = onTheWay.get(id) ?? new Set();
    onTheWay.set(id, all.add(sent));
    try {
      return await run();
    } finally {
      all.delete(sent);
      if (all.size === 0) onTheWay.delete(id);
    }
  }

  const partHash = (rec: Rec, name: string) => contentHash(config.parts?.read(rec, name) ?? null);

  function partsOf(
    bare: Rec,
    parts: Record<string, unknown>,
    sent: readonly UnsavedChange<Tab>[],
  ): NonNullable<UnsavedEntry['parts']> {
    const put = (name: string, value: unknown) =>
      partHash(config.parts!.write(bare, name, value, 0), name);
    return Object.fromEntries(
      Object.entries(parts).map(([name, to]) => [
        name,
        {
          to,
          is: put(name, to),
          over: [
            partHash(bare, name),
            ...sent.flatMap((s) => (s.parts && name in s.parts ? put(name, s.parts[name]) : [])),
          ],
        },
      ]),
    );
  }

  function entryOf(id: string, change: UnsavedChange<Tab>, at: number): UnsavedEntry {
    const h = held.get(id);
    const sent = [...(onTheWay.get(id) ?? [])];
    const metas = sent.flatMap((s) => s.meta ?? []);
    // Every copy of a tab the record may hold when this entry is read; null when this window cannot say.
    const basesOf = (tabId: string): (Tab | null)[] | null => {
      if (!h) return null;
      const going = sent.flatMap((s) => (s.tabs ?? []).filter((t) => t.id === tabId).map(asStored));
      const now = h.tabs.get(tabId);
      return now === null ? null : [now ?? null, ...going];
    };
    const { meta } = change;
    const names = metas.flatMap((m) => m.name ?? []);
    return {
      v: 1,
      at,
      seen: h ? [h.savedAt, ...sent.map((s) => s.at)] : [],
      tabs: (change.tabs ?? []).map((t) => keepTab(asStored(t), basesOf(t.id))),
      gone: (change.deletedIds ?? []).map((tabId) => ({
        id: tabId,
        over: basesOf(tabId)?.map((b) => (b ? contentHash(b) : '')) ?? null,
      })),
      ...(meta?.name !== undefined && h && [h.name, ...names].some((n) => n !== meta.name)
        ? { name: { to: meta.name, over: [h.name, ...names] } }
        : {}),
      ...(meta?.presentation !== undefined && h
        ? {
            deck: {
              to: meta.presentation,
              over: [
                h.deck,
                ...metas.flatMap((m) =>
                  m.presentation === undefined ? [] : deckOf(m.presentation),
                ),
              ],
            },
          }
        : {}),
      ...(meta?.tabs && h
        ? {
            order: {
              to: meta.tabs,
              over: [h.order, ...metas.flatMap((m) => (m.tabs ? [arrangement(m.tabs)] : []))],
            },
          }
        : {}),
      ...(change.extra === undefined ? {} : { extra: change.extra }),
      ...(change.parts && h?.bare ? { parts: partsOf(h.bare, change.parts, sent) } : {}),
    };
  }

  const atOf = (key: string) => Number(key.slice(key.lastIndexOf(':') + 1).split('-')[0]) || 0;

  /** Writes what is unsaved at once, answering its key. Null when it could not be kept (too large, or the storage is
   *  full or blocked): the IndexedDB write is then all there is. */
  function keep(id: string, change: UnsavedChange<Tab>, at: number): string | null {
    try {
      const text = JSON.stringify(entryOf(id, change, at));
      if (text.length > UNSAVED_EDIT_MAX_CHARS) {
        debugLog('[offline-store] last edits too large to keep', { chars: text.length });
        return null;
      }
      const key = `${unsavedEditsKey(config.store, id)}${at}-${Math.random().toString(36).slice(2, 8)}`;
      window.localStorage.setItem(key, text);
      // The product's own writes are dropped as they land, not by a tab's save landing.
      if (change.extra === undefined && !change.parts)
        mine.set(id, (mine.get(id) ?? new Set()).add(key));
      return key;
    } catch (err) {
      debugLog('[offline-store] last edits not kept', { error: String(err) });
      return null;
    }
  }

  /** This window's own entries from before `at` go: a save it made then has landed. One landing late, while the page
   *  goes, never takes the newer entry with it. */
  function dropMineBefore(id: string, at: number): void {
    const keys = mine.get(id);
    for (const key of keys ?? [])
      if (atOf(key) < at) {
        removeLocalStorageSafe(key);
        keys!.delete(key);
      }
  }

  // Every entry's key here, of one item or of all.
  function keys(id?: string): string[] {
    const start = unsavedEditsKey(config.store, id);
    const out: string[] = [];
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key?.startsWith(start)) out.push(key);
      }
    } catch {
      // No storage: nothing was kept.
    }
    return out;
  }

  /** An item's entries, the newest first: two windows closed on the same tab leave the later one's. */
  function entries(id: string): { key: string; entry: UnsavedEntry }[] {
    return keys(id)
      .sort((a, b) => atOf(b) - atOf(a))
      .flatMap((key) => {
        const entry = safeJson(readLocalStorageSafe(key) ?? '') as UnsavedEntry | null;
        if (entry?.v === 1 && Array.isArray(entry.tabs) && Array.isArray(entry.gone))
          return [{ key, entry }];
        removeLocalStorageSafe(key);
        return [];
      });
  }

  /** The record with an entry put into it, or undefined when there is nothing to change. `fit`: each tab as it may
   *  go in, or null to leave it out. */
  function restore(
    rec: Rec,
    entry: UnsavedEntry,
    fit: (tab: Tab, stored: Tab | undefined) => Tab | null = (tab) => tab,
  ): Rec | undefined {
    const known = (over: string[] | null, stored: TabLike | undefined) =>
      over ? over.includes(stored ? contentHash(stored) : '') : entry.seen.includes(rec.savedAt);
    const before = arrangement(rec.tabs);
    let next = rec;
    for (const kept of entry.tabs) {
      const stored = (rec.tabs as Tab[]).find((t) => t.id === kept.id);
      if (stored && contentHash(stored) === kept.is) continue;
      const onto = known(kept.over, stored) ? restoredTab(kept, stored) : ontoSaved(kept, stored);
      if (!onto) {
        debugLog('[offline-store] last edit left out: the tab was saved since', { tab: kept.id });
        continue;
      }
      const tab = fit(onto as Tab, stored);
      if (tab && !(stored && same(tab, stored))) next = config.upsertTab(next, tab, entry.at);
    }
    for (const { id, over } of entry.gone) {
      const stored = rec.tabs.find((t) => t.id === id);
      if (stored && known(over, stored)) next = config.removeTab(next, id, entry.at);
    }
    const { name, deck, order } = entry;
    if (name && name.to !== rec.name && name.over.includes(rec.name))
      next = config.applyMeta(next, { name: name.to }, entry.at);
    const storedDeck = deckOf((rec as { presentation?: unknown }).presentation);
    if (deck && deckOf(deck.to) !== storedDeck && deck.over.includes(storedDeck))
      next = config.applyMeta(next, { presentation: deck.to }, entry.at);
    if (order && order.over.some((o) => same(common(before, o), common(o, before)))) {
      const moved = config.applyMeta(next, { tabs: order.to }, entry.at);
      if (!same(arrangement(moved.tabs), arrangement(next.tabs))) next = moved;
    }
    for (const [name, { to, is, over }] of Object.entries(entry.parts ?? {})) {
      const now = partHash(rec, name);
      if (is !== now && over.includes(now)) next = config.parts!.write(next, name, to, entry.at);
    }
    // An older entry never moves the record's time back.
    return next === rec ? undefined : { ...next, savedAt: Math.max(rec.savedAt, entry.at) };
  }

  return {
    noteRecord,
    noteTab,
    noteWrite,
    notePart,
    partsOnTheWay,
    onTheWayIds: () => [...onTheWay.keys()],
    track,
    keep,
    dropMineBefore,
    entries,
    restore,
    /** The items with entries here. */
    itemIds: () => [...new Set(keys().map((k) => k.slice(prefix.length, k.lastIndexOf(':'))))],
    drop: (id: string) => {
      for (const key of keys(id)) removeLocalStorageSafe(key);
      mine.delete(id);
      held.delete(id);
    },
    dropKey: removeLocalStorageSafe,
    has: (id: string) => keys(id).length > 0,
  };
}
