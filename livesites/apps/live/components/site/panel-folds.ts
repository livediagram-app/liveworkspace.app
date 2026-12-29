'use client';
// Which Design panel groups are folded (site-editor.md "Design panel", "Groups in containers"): by the group's name,
// the same for every selection, kept in this browser so a group folded stays folded.
import { useSyncExternalStore } from 'react';

const KEY = 'livesites.panel-folded';
const listeners = new Set<() => void>();
let folded: ReadonlySet<string> | null = null;

function read(): ReadonlySet<string> {
  if (folded) return folded;
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    folded = new Set(
      Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [],
    );
  } catch {
    folded = new Set();
  }
  return folded;
}

const EMPTY: ReadonlySet<string> = new Set();

export function setPanelFolded(title: string, fold: boolean): void {
  const next = new Set(read());
  if (fold) next.add(title);
  else next.delete(title);
  folded = next;
  try {
    localStorage.setItem(KEY, JSON.stringify([...next]));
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
    () => read().has(title),
    () => EMPTY.has(title),
  );
}

/** Tests start with every group open. */
export function resetPanelFoldsForTests(): void {
  folded = new Set();
  try {
    localStorage.removeItem(KEY);
  } catch {
    // no storage
  }
}
