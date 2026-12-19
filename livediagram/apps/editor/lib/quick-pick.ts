import { useSyncExternalStore } from 'react';
import type { EditorMode } from '@livediagram/document';

// Quick Pick's memory (docs/specs/007-editor/toolbar-layout.md "Quick Pick", Work Tracker 1923): the elements this
// person used last in each mode, newest first, kept in this browser per mode, and the starters that fill the slots
// until they have used any. Ids are palette tile ids (palette-tile-defs), so a pick is exactly the tile its category
// shows. Beside the recents, the picks this person removed (Remove From Quick Pick, Work Tracker 1986): kept out of the
// slots, a starter included, until they are used again.

/** How many picks the bar shows: five fixed slots, so it never changes width. */
export const QUICK_PICK_SLOTS = 5;

/** How many removed picks a mode keeps: more than its first categories offer, so the key stays small. */
export const QUICK_PICK_REMOVED_MAX = 50;

/** The modes with a category bar, and so with Quick Pick (CATEGORY_BAR_MODES). */
export type QuickPickMode = Extract<EditorMode, 'diagram' | 'workshop'>;

export const isQuickPickMode = (mode: EditorMode): mode is QuickPickMode =>
  mode === 'diagram' || mode === 'workshop';

/** What fills the slots before anything is used, in order (owner, 2026-12-18): Square, Circle, Diamond, Arrow and
 *  the Shape Pen; Workshop has no Shape Pen, so Sticky Note takes its slot (the design's pick). */
export const QUICK_PICK_STARTERS: Readonly<Record<QuickPickMode, readonly string[]>> = {
  diagram: ['shapes:square', 'shapes:circle', 'shapes:diamond', 'tools:arrow', 'tools:shape-pen'],
  workshop: ['shapes:square', 'shapes:circle', 'shapes:diamond', 'tools:arrow', 'tools:sticky'],
};

/** The recents with `id` used now: first, never twice, the one used longest ago dropping off past the slots. */
export function rememberPick(recents: readonly string[], id: string): string[] {
  return [id, ...recents.filter((r) => r !== id)].slice(0, QUICK_PICK_SLOTS);
}

/** The recents without `id`: a pick removed from Quick Pick. */
export function forgetPick(recents: readonly string[], id: string): string[] {
  return recents.filter((r) => r !== id);
}

/** The slots' tiles, in order: the recents this palette offers, newest first, then its starters, then the rest of what
 *  it offers in its order, so the five stay filled; never one this person removed. */
export function quickPickIds(
  recents: readonly string[],
  starters: readonly string[],
  offered: ReadonlySet<string>,
  removed: ReadonlySet<string> = new Set(),
): string[] {
  const ids: string[] = [];
  for (const source of [recents, starters, offered]) {
    for (const id of source) {
      if (ids.length === QUICK_PICK_SLOTS) return ids;
      if (offered.has(id) && !removed.has(id) && !ids.includes(id)) ids.push(id);
    }
  }
  return ids;
}

/** Where a mode's recents are kept in this browser: per person, never in the document. */
export const quickPickKey = (mode: QuickPickMode) => `palette:quick-pick:${mode}`;

/** Where a mode's removed picks are kept, beside its recents. */
export const quickPickRemovedKey = (mode: QuickPickMode) => `palette:quick-pick:${mode}:removed`;

const NONE: readonly string[] = [];
// The lists as last read or written, by storage key: one array per change, so a subscriber re-renders only on a change.
const cache = new Map<string, readonly string[]>();
const listeners = new Set<() => void>();

// A list of tile ids under `key`, at most `max`. A refused, cleared or garbled storage reads as none.
function readList(key: string, max: number): readonly string[] {
  const known = cache.get(key);
  if (known) return known;
  let read: readonly string[] = NONE;
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) {
      read = parsed.filter((id): id is string => typeof id === 'string').slice(0, max);
    }
  } catch {
    read = NONE;
  }
  cache.set(key, read);
  return read;
}

// Keeps `next` under `key` for every palette showing it. Storage that refuses keeps it for the page.
function writeList(key: string, next: readonly string[]): void {
  cache.set(key, next);
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Kept for this page load only.
  }
}

const tell = () => {
  for (const listener of listeners) listener();
};

/** A mode's recents, newest first. A refused, cleared or garbled storage reads as none, so the starters show. */
export function readQuickPicks(mode: QuickPickMode): readonly string[] {
  return readList(quickPickKey(mode), QUICK_PICK_SLOTS);
}

/** The picks this person removed from a mode's Quick Pick, newest first. */
export function readRemovedPicks(mode: QuickPickMode): readonly string[] {
  return readList(quickPickRemovedKey(mode), QUICK_PICK_REMOVED_MAX);
}

/** Puts `id` first in a mode's recents, and back in Quick Pick if it was removed, for every palette showing them. */
export function notePick(mode: QuickPickMode, id: string): void {
  const removed = readRemovedPicks(mode);
  const wasRemoved = removed.includes(id);
  if (wasRemoved) writeList(quickPickRemovedKey(mode), forgetPick(removed, id));
  const was = readQuickPicks(mode);
  if (was[0] !== id) writeList(quickPickKey(mode), rememberPick(was, id));
  if (wasRemoved || was[0] !== id) tell();
}

/** Removes `id` from a mode's Quick Pick (Work Tracker 1986): out of the recents, and kept out of the slots, a starter
 *  included, until it is used again. */
export function removePick(mode: QuickPickMode, id: string): void {
  const was = readQuickPicks(mode);
  if (was.includes(id)) writeList(quickPickKey(mode), forgetPick(was, id));
  const removed = readRemovedPicks(mode);
  if (removed[0] !== id) {
    writeList(
      quickPickRemovedKey(mode),
      [id, ...forgetPick(removed, id)].slice(0, QUICK_PICK_REMOVED_MAX),
    );
  }
  tell();
}

/** Forgets what was read, so the next read goes to storage again (tests, another tab's write). */
export function resetQuickPicks(): void {
  cache.clear();
  tell();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab of this browser used an element: its recents show here too.
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith('palette:quick-pick:')) resetQuickPicks();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** A mode's recents, newest first, kept current as elements are used. */
export function useQuickPicks(mode: QuickPickMode): readonly string[] {
  return useSyncExternalStore(
    subscribe,
    () => readQuickPicks(mode),
    () => NONE,
  );
}

/** A mode's removed picks, kept current as picks are removed and used again. */
export function useRemovedPicks(mode: QuickPickMode): readonly string[] {
  return useSyncExternalStore(
    subscribe,
    () => readRemovedPicks(mode),
    () => NONE,
  );
}
