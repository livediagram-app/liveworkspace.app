import { useSyncExternalStore } from 'react';
import type { EditorMode } from '@livediagram/document';

// Quick Pick's memory (docs/specs/007-editor/toolbar-layout.md "Quick Pick", Work Tracker 1923): the elements this
// person used last in each mode, newest first, kept in this browser per mode, and the starters that fill the slots
// until they have used any. Ids are palette tile ids (palette-tile-defs), so a pick is exactly the tile its category
// shows.

/** How many picks the bar shows: five fixed slots, so it never changes width. */
export const QUICK_PICK_SLOTS = 5;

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

/** The slots' tiles, in order: the recents this palette offers, newest first, then its starters to fill the rest. */
export function quickPickIds(
  recents: readonly string[],
  starters: readonly string[],
  offered: ReadonlySet<string>,
): string[] {
  const ids: string[] = [];
  for (const id of [...recents, ...starters]) {
    if (ids.length === QUICK_PICK_SLOTS) break;
    if (offered.has(id) && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** Where a mode's recents are kept in this browser: per person, never in the document. */
export const quickPickKey = (mode: QuickPickMode) => `palette:quick-pick:${mode}`;

const NONE: readonly string[] = [];
// The recents as last read or written, per mode: one array per change, so a subscriber re-renders only on a change.
const cache = new Map<QuickPickMode, readonly string[]>();
const listeners = new Set<() => void>();

/** A mode's recents, newest first. A refused, cleared or garbled storage reads as none, so the starters show. */
export function readQuickPicks(mode: QuickPickMode): readonly string[] {
  const known = cache.get(mode);
  if (known) return known;
  let read: readonly string[] = NONE;
  try {
    const raw = window.localStorage.getItem(quickPickKey(mode));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) {
      read = parsed.filter((id): id is string => typeof id === 'string').slice(0, QUICK_PICK_SLOTS);
    }
  } catch {
    read = NONE;
  }
  cache.set(mode, read);
  return read;
}

/** Puts `id` first in a mode's recents, for every palette showing them. Storage that refuses keeps it for the page. */
export function notePick(mode: QuickPickMode, id: string): void {
  const was = readQuickPicks(mode);
  if (was[0] === id) return;
  const next = rememberPick(was, id);
  cache.set(mode, next);
  try {
    window.localStorage.setItem(quickPickKey(mode), JSON.stringify(next));
  } catch {
    // Kept for this page load only.
  }
  for (const listener of listeners) listener();
}

/** Forgets what was read, so the next read goes to storage again (tests, another tab's write). */
export function resetQuickPicks(): void {
  cache.clear();
  for (const listener of listeners) listener();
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
