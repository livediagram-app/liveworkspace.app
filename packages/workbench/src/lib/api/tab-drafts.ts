// Drafts of unsaved changes (livediagram's docs/specs/006-document/delta-saves.md "Drafts of unsaved changes"): the
// unload flush keeps a copy of each tab it sends in this browser, stamped with the revision of the base copy it was
// based on, and the next load of that tab decides what to do with it. A draft never overwrites newer work: it is put
// back on screen while the api still holds its revision, or over a newer copy that left alone everything the draft
// changed (a Verify that moved only the revision: the draft keeps what it changed over the save baseline,
// fingerprinted, to tell). The product binds the storage (`TabDraftStore`); every call into it is guarded, so an
// editor without browser storage keeps no drafts and works as before.
import { elementsDigestSync, tabSaveDigest } from '@liveworkspace/api-schema/tab-delta';
import { debugLog } from '../debug-log';

/** The longest tab JSON a draft holds, about six times a 2,000-element tab. Safe range: 1,000,000 to 8,000,000. */
export const TAB_DRAFT_MAX_CHARS = 4_000_000;

const TAB_DRAFT_VERSION = 1;

/** One draft as stored. */
export type TabDraftRecord = {
  v: typeof TAB_DRAFT_VERSION;
  // The revision of the base copy the draft was made over.
  baseRev: number;
  // The tab as the flush sent it, as JSON.
  tab: string;
  // The elements the flush's delta added or updated, and removed, over the base copy; null when it planned none.
  changed: string[] | null;
  removed: string[] | null;
  // What this editor's own unanswered saves sent over the same base copy, as digests (`tabSaveDigest`; of the elements
  // alone in a draft from before it): one of them may be what the api holds at the next revision. Absent for none.
  own?: string[];
  // What the draft changed over the save baseline (`draftChangesOver`). Absent in a draft written before it was kept,
  // or with no baseline to compare: judged by its elements alone.
  over?: TabDraftChanges;
  // Beside `over`, what it changed since each of those saves, with that save's fingerprints: a part stored as one of
  // them sent it is this editor's own, though the api stored something else of somebody's with it.
  sent?: TabDraftChanges[];
};

/** Each tab field and each element (by id) a draft changed or removed over the save baseline, with the fingerprint
 *  of the baseline's value (`valueFingerprint`), or null where the baseline had no such field or element. */
export type TabDraftChanges = {
  fields: Record<string, string | null>;
  elements: Record<string, string | null>;
};

/** Where drafts live, bound by the product. Any call may throw or reject; the drafts swallow it. `write` and `remove`
 *  start at once and are never awaited: the page may be going. */
export type TabDraftStore = {
  read: (key: string) => Promise<unknown>;
  write: (key: string, record: TabDraftRecord) => void;
  remove: (key: string) => void;
};

type DraftTab = { id: string; elements: unknown[]; name?: unknown };

// JSON with every object's keys in order, so the same value stored by the api (which may rebuild an object with its
// keys in another order) reads the same.
function canonicalJson(value: unknown): string {
  if (value === undefined) return 'undefined';
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, (v as Record<string, unknown>)[k]]),
        )
      : v,
  );
}

/** The fingerprint of a field's or an element's value: SHA-256 of its canonical JSON; null for none. */
function valueFingerprint(value: unknown): string | null {
  return value === undefined ? null : elementsDigestSync([canonicalJson(value)]);
}

const elementId = (el: unknown): unknown => (el as { id?: unknown } | null)?.id;
const byElementId = (els: readonly unknown[]) =>
  new Map(els.map((el) => [elementId(el), el] as const));

/** What `tab` changed over `baseline` (the save baseline, as the flush sends tabs): every field besides `id` and
 *  `elements`, and every element by id, whose canonical JSON differs, with the baseline's fingerprint. Synchronous, for
 *  the unload flush. */
export function draftChangesOver(
  baseline: Record<string, unknown> | { elements: readonly unknown[] },
  tab: Record<string, unknown> | { elements: readonly unknown[] },
): TabDraftChanges {
  const was = baseline as Record<string, unknown>;
  const now = tab as Record<string, unknown>;
  const fields: Record<string, string | null> = {};
  for (const key of new Set([...Object.keys(was), ...Object.keys(now)])) {
    // The same object is the same value (an edit replaces what it changes), and costs the going page no JSON.
    if (key === 'id' || key === 'elements' || was[key] === now[key]) continue;
    if (canonicalJson(was[key]) !== canonicalJson(now[key]))
      fields[key] = valueFingerprint(was[key]);
  }
  const elements: Record<string, string | null> = {};
  const wasEls = Array.isArray(was.elements) ? (was.elements as unknown[]) : [];
  const nowEls = Array.isArray(now.elements) ? (now.elements as unknown[]) : [];
  const before = byElementId(wasEls);
  const after = byElementId(nowEls);
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    if (typeof id !== 'string' || before.get(id) === after.get(id)) continue;
    if (canonicalJson(before.get(id)) !== canonicalJson(after.get(id)))
      elements[id] = valueFingerprint(before.get(id));
  }
  return { fields, elements };
}

/** What the next load found: no draft, one that landed after all, one to put back on screen, or one somebody's newer
 *  save overtook (removed; the editor says so). */
export type TabDraftVerdict<T> =
  | { kind: 'none' }
  | { kind: 'saved' }
  | { kind: 'replay'; tab: T }
  | { kind: 'stale'; name: string | null };

/** Told when a load puts a draft back (`replay`, taken with `takeReplay`) or drops one (`stale`). */
export type TabDraftEvent = {
  kind: 'replay' | 'stale';
  ownerId: string;
  itemId: string;
  tabId: string;
  name: string | null;
  // The tab of a dropped one, as the draft had it: the only copy left.
  tab?: unknown;
};

const isIdList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((id) => typeof id === 'string');

const isFingerprints = (v: unknown): v is Record<string, string | null> =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  Object.values(v).every((f) => f === null || typeof f === 'string');

// The draft's changes as stored: undefined when absent, null when present and unreadable.
function parseChanges(v: unknown): TabDraftChanges | undefined | null {
  if (v === undefined) return undefined;
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Partial<Record<keyof TabDraftChanges, unknown>>;
  if (!isFingerprints(o.fields) || !isFingerprints(o.elements)) return null;
  return { fields: o.fields, elements: o.elements };
}

// The stored draft with its tab parsed, or null when it is not one this build wrote for this tab.
function parseDraft(
  raw: unknown,
  tabId: string,
): (Omit<TabDraftRecord, 'tab'> & { tab: DraftTab }) | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Partial<Record<keyof TabDraftRecord, unknown>>;
  if (r.v !== TAB_DRAFT_VERSION || typeof r.tab !== 'string') return null;
  if (!Number.isSafeInteger(r.baseRev) || (r.baseRev as number) < 0) return null;
  const changed = r.changed === null ? null : isIdList(r.changed) ? r.changed : undefined;
  const removed = r.removed === null ? null : isIdList(r.removed) ? r.removed : undefined;
  if (changed === undefined || removed === undefined) return null;
  const over = parseChanges(r.over);
  if (over === null) return null;
  let tab: unknown;
  try {
    tab = JSON.parse(r.tab);
  } catch {
    return null;
  }
  const t = tab as Partial<DraftTab> | null;
  if (typeof t !== 'object' || t === null || t.id !== tabId || !Array.isArray(t.elements)) {
    return null;
  }
  return {
    v: TAB_DRAFT_VERSION,
    baseRev: r.baseRev as number,
    tab: t as DraftTab,
    changed,
    removed,
    ...(isIdList(r.own) ? { own: r.own } : {}),
    ...(over ? { over } : {}),
    ...(Array.isArray(r.sent) ? { sent: r.sent.map(parseChanges).filter((s) => !!s) } : {}),
  };
}

// Whether every element the draft changed is stored as the draft has it and every one it removed is gone: the
// flush landed, and a later save of somebody else's did not touch them.
function landedIn(
  draft: { tab: DraftTab; changed: string[]; removed: string[] },
  stored: readonly unknown[],
): boolean {
  const byId = (els: readonly unknown[]) =>
    new Map(els.map((el) => [(el as { id?: unknown }).id, el] as const));
  const storedById = byId(stored);
  const draftById = byId(draft.tab.elements);
  if (draft.removed.some((id) => storedById.has(id))) return false;
  return draft.changed.every((id) => {
    const mine = draftById.get(id);
    const theirs = storedById.get(id);
    return mine !== undefined && JSON.stringify(mine) === JSON.stringify(theirs);
  });
}

// Whether what is stored is a save this editor itself had out as the draft was made, and nothing since.
function isOwnSave(
  draft: Pick<TabDraftRecord, 'baseRev' | 'own'>,
  stored: { rev: number; elements: readonly unknown[]; tab?: Record<string, unknown> },
): boolean {
  if (stored.rev !== draft.baseRev + 1 || !draft.own?.length) return false;
  return (
    draft.own.includes(tabSaveDigest(stored.tab ?? { elements: stored.elements })) ||
    draft.own.includes(elementsDigestSync(stored.elements))
  );
}

// The draft's changes put onto the tab as stored (`stored`), a newer copy than the one it was made over: 'landed'
// when the stored copy already holds every part of them, 'clash' when somebody changed a part of them since (stored
// with neither the draft's value, the baseline's nor one this editor's own save sent), else the stored tab with them on. An element the draft added
// goes after the one before it in the draft (first when none is stored).
function ontoStored(
  draft: DraftTab,
  over: TabDraftChanges,
  sent: readonly TabDraftChanges[],
  stored: { elements: readonly unknown[]; tab?: Record<string, unknown> },
): 'landed' | 'clash' | Record<string, unknown> {
  const theirs = stored.tab ?? { elements: stored.elements };
  const mine = draft as unknown as Record<string, unknown>;
  let landed = true;
  // Whether a part is stored as the draft has it (true), as the baseline or an own save had it (false), or changed
  // since (null). One only an own save changed, put back here since, is theirs to change.
  const judge = (of: keyof TabDraftChanges, key: string, now: unknown, wanted: unknown) => {
    if (canonicalJson(now) === canonicalJson(wanted)) return true;
    const print = valueFingerprint(now);
    const was = [over, ...sent].filter((changes) => Object.hasOwn(changes[of], key));
    if (was.some((changes) => changes[of][key] === print)) return false;
    return Object.hasOwn(over[of], key) ? null : true;
  };
  const keysOf = (of: keyof TabDraftChanges) =>
    new Set([over, ...sent].flatMap((changes) => Object.keys(changes[of])));
  const fields: Record<string, unknown> = {};
  for (const key of keysOf('fields')) {
    const held = judge('fields', key, theirs[key], mine[key]);
    if (held === null) return 'clash';
    if (!held) {
      landed = false;
      fields[key] = mine[key];
    }
  }
  const storedById = byElementId(stored.elements);
  const draftById = byElementId(draft.elements);
  const put = new Set<string>();
  for (const id of keysOf('elements')) {
    const held = judge('elements', id, storedById.get(id), draftById.get(id));
    if (held === null) return 'clash';
    if (!held) {
      landed = false;
      put.add(id);
    }
  }
  if (landed) return 'landed';
  const elements = stored.elements
    .filter((el) => !put.has(elementId(el) as string) || draftById.has(elementId(el)))
    .map((el) => (put.has(elementId(el) as string) ? draftById.get(elementId(el)) : el));
  const at = new Set(elements.map(elementId));
  let after: unknown = undefined;
  for (const el of draft.elements) {
    const id = elementId(el);
    if (put.has(id as string) && !at.has(id)) {
      const i = after === undefined ? -1 : elements.findIndex((s) => elementId(s) === after);
      elements.splice(i + 1, 0, el);
      at.add(id);
    }
    if (at.has(id)) after = id;
  }
  return { ...theirs, ...fields, id: draft.id, elements };
}

/** The verdict on `draft` over the tab as stored (`tab`: the whole of it, when the caller has it): put back while the
 *  api holds its revision, or this editor's own save over it. Past that, a draft that kept what it changed over the
 *  save baseline is landed when every part of that is stored, put back onto the stored tab when nobody changed any
 *  part of it since, else overtaken; one that did not is landed when the stored elements are the draft's (or hold
 *  every change it made), else overtaken. */
export function judgeTabDraft<T>(
  draft: Omit<TabDraftRecord, 'tab'> & { tab: DraftTab },
  stored: { rev: number; elements: readonly unknown[]; tab?: Record<string, unknown> },
): TabDraftVerdict<T> {
  if (stored.rev === draft.baseRev || isOwnSave(draft, stored)) {
    return { kind: 'replay', tab: draft.tab as T };
  }
  const stale = {
    kind: 'stale',
    name: typeof draft.tab.name === 'string' ? draft.tab.name : null,
  } as const;
  if (draft.over) {
    const onto = ontoStored(draft.tab, draft.over, draft.sent ?? [], stored);
    if (onto === 'landed') return { kind: 'saved' };
    if (onto === 'clash') return stale;
    return { kind: 'replay', tab: onto as T };
  }
  if (JSON.stringify(draft.tab.elements) === JSON.stringify(stored.elements)) {
    return { kind: 'saved' };
  }
  const { changed, removed } = draft;
  if (changed && removed && landedIn({ tab: draft.tab, changed, removed }, stored.elements)) {
    return { kind: 'saved' };
  }
  return stale;
}

export function createTabDrafts<T extends { id: string }>(store: TabDraftStore) {
  const keyOf = (ownerId: string, itemId: string, tabId: string) => `${ownerId}␟${itemId}␟${tabId}`;
  // The drafts this page knows of, by key, at the order they were written or put back; a save clears one only when
  // it started after it, since only then does it carry the draft's content.
  const known = new Map<string, number>();
  let order = 0;
  // Drafts a load put back, waiting for the editor to take them on screen.
  const replays = new Map<string, T>();
  const listeners = new Set<(event: TabDraftEvent) => void>();

  const guarded = (step: () => void) => {
    try {
      step();
    } catch {
      // No browser storage: no drafts, and the editor works as before.
    }
  };
  const remove = (key: string) => {
    known.delete(key);
    guarded(() => store.remove(key));
  };
  const emit = (event: TabDraftEvent) => {
    for (const listener of listeners) guarded(() => listener(event));
  };

  /** Keep `draft` for the tab, replacing any older one; past TAB_DRAFT_MAX_CHARS it is not kept and an older one goes. */
  function write(
    ownerId: string,
    itemId: string,
    tabId: string,
    draft: Omit<TabDraftRecord, 'v'>,
  ): void {
    const key = keyOf(ownerId, itemId, tabId);
    if (draft.tab.length > TAB_DRAFT_MAX_CHARS) {
      debugLog('[tab-draft] too large to keep', { tabId, chars: draft.tab.length });
      remove(key);
      return;
    }
    known.set(key, ++order);
    guarded(() => store.write(key, { v: TAB_DRAFT_VERSION, ...draft }));
  }

  /** The order a save starts at, for `saveLanded`. */
  function saveStarted(): number {
    return ++order;
  }

  /** A save of the tab that started at `startedAt` landed: a draft kept before it is in what it stored, so it goes. */
  function saveLanded(ownerId: string, itemId: string, tabId: string, startedAt: number): void {
    const key = keyOf(ownerId, itemId, tabId);
    const at = known.get(key);
    if (at === undefined || at > startedAt) return;
    remove(key);
  }

  /** The stored draft for the tab, read beside the tab's own load; undefined when none (or storage fails). */
  async function read(ownerId: string, itemId: string, tabId: string): Promise<unknown> {
    try {
      return await store.read(keyOf(ownerId, itemId, tabId));
    } catch {
      return undefined;
    }
  }

  /** Decide on the draft `read` answered, now the tab as stored is known. A draft put back waits in `takeReplay`;
   *  every other draft is removed. */
  function settle(
    ownerId: string,
    itemId: string,
    tabId: string,
    raw: unknown,
    stored: { rev: number; elements: readonly unknown[]; tab?: Record<string, unknown> },
    normalize: (tab: T) => T = (tab) => tab,
  ): TabDraftVerdict<T> {
    if (raw === undefined || raw === null) return { kind: 'none' };
    const key = keyOf(ownerId, itemId, tabId);
    const draft = parseDraft(raw, tabId);
    if (!draft) {
      remove(key);
      return { kind: 'none' };
    }
    const verdict = judgeTabDraft<T>(draft, stored);
    debugLog('[tab-draft] found', { tabId, verdict: verdict.kind, baseRev: draft.baseRev });
    if (verdict.kind !== 'replay') {
      remove(key);
      if (verdict.kind === 'stale') {
        emit({
          kind: 'stale',
          ownerId,
          itemId,
          tabId,
          name: verdict.name,
          tab: normalize(draft.tab as unknown as T),
        });
      }
      return verdict;
    }
    const tab = normalize(verdict.tab);
    known.set(key, ++order);
    replays.set(key, tab);
    emit({ kind: 'replay', ownerId, itemId, tabId, name: null });
    return { kind: 'replay', tab };
  }

  /** The draft a load put back for the tab, once: the editor puts it on screen as an unsaved edit. */
  function takeReplay(ownerId: string, itemId: string, tabId: string): T | null {
    const key = keyOf(ownerId, itemId, tabId);
    const tab = replays.get(key) ?? null;
    replays.delete(key);
    return tab;
  }

  /** The editor could not put the tab's draft on screen (the tab was edited since it loaded): it goes, so no later
   *  load brings it back over newer edits. */
  function discard(ownerId: string, itemId: string, tabId: string): void {
    const key = keyOf(ownerId, itemId, tabId);
    replays.delete(key);
    remove(key);
  }

  /** Hear each draft a load puts back or drops. Answers the unsubscribe. */
  function subscribe(listener: (event: TabDraftEvent) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { write, saveStarted, saveLanded, read, settle, takeReplay, discard, subscribe };
}
