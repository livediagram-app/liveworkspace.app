'use client';
// Which Design panel groups are folded (site-editor.md "Design panel", "Groups in containers"): by the group's name,
// the same for every selection, kept in this browser so a group folded or opened stays so. A group the person has not
// touched follows FOLDED_AT_FIRST: the finer settings start folded, what the selection is (its words, picture, items,
// look and where its answers go) starts open (Thomas, 2026-12-29: "collapse categories in the right sidebar by default
// except the most critical ones").
import { useSyncExternalStore } from 'react';

/** The groups that start folded until the person opens them. */
export const FOLDED_AT_FIRST: ReadonlySet<string> = new Set([
  'Layout',
  'Background',
  'Colour',
  'Frame',
  'Size',
  'Orientation',
  'Visibility',
  'Motion',
  'Around the Pages',
]);

const KEY = 'livesites.panel-folds';
const listeners = new Set<() => void>();
type Folds = Readonly<Record<string, boolean>>;
let folds: Folds | null = null;

function read(): Folds {
  if (folds) return folds;
  const out: Record<string, boolean> = {};
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
      for (const [k, v] of Object.entries(parsed)) if (typeof v === 'boolean') out[k] = v;
  } catch {
    // Unreadable: every group as it starts.
  }
  folds = out;
  return folds;
}

const isFolded = (all: Folds, title: string): boolean => all[title] ?? FOLDED_AT_FIRST.has(title);

export function setPanelFolded(title: string, fold: boolean): void {
  const next = { ...read(), [title]: fold };
  folds = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode or full storage: the fold still holds for this visit.
  }
  for (const l of listeners) l();
}

export function usePanelFolded(title: string): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => isFolded(read(), title),
    () => isFolded({}, title),
  );
}

/** Tests start with nothing touched. */
export function resetPanelFoldsForTests(): void {
  folds = {};
  try {
    localStorage.removeItem(KEY);
  } catch {
    // no storage
  }
}
