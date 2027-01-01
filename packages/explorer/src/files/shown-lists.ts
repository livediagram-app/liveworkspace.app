// The lists of files on screen (one-explorer.md "Opening a file"): each notes its files in the order it draws them, and
// the viewer walks the one its file was opened from.

import type { Item } from '@liveworkspace/index-client';

type Noted = { files: readonly Item[]; ranked: boolean };
export type ShownLists = ReturnType<typeof createShownLists>;

export function createShownLists() {
  const lists = new Set<Noted>();
  const listeners = new Set<() => void>();
  let version = 0;
  const changed = () => {
    version++;
    for (const listener of listeners) listener();
  };
  return {
    /** Notes a list; answers what forgets it. */
    note: (files: readonly Item[], ranked: boolean): (() => void) => {
      const noted = { files, ranked };
      lists.add(noted);
      changed();
      return () => {
        lists.delete(noted);
        changed();
      };
    },
    /** The list holding a file: one noted in the order it is drawn in first, else the one noted last. */
    holding: (id: string): readonly Item[] | null => {
      let found: Noted | null = null;
      for (const list of lists)
        if (list.files.some((f) => f.id === id) && (!found?.ranked || list.ranked)) found = list;
      return found?.files ?? null;
    },
    version: () => version,
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
