// How many items each space's Trash holds, as far as this page knows (liveworkspace/docs/specs/004-index/one-explorer.md
// "A space's tabs", Work Tracker 1716): the Trash tab shows only while its space's Trash holds something. Nothing here
// asks the index: a read the page already makes says the count (the Dashboard's answer, the Trash list loaded whole),
// and the Explorer's own Trash, Restore and Delete Forever move it at once, before the index answers, as the overlay
// moves the lists. A read laid down after a move already holds it, so each count keeps only the moves made since the
// read it came from started. One store per index client, so pages (and tests) never share one.

import { useCallback, useSyncExternalStore } from 'react';

/** A space's key here: a team's id, or '' for My Work (whose Trash also holds what was archived, then deleted). */
export type TrashKey = string;

type Move = { by: number; at: number };
type Known = { base: number | null; at: number; moves: Move[] };
type Store = { spaces: Map<TrashKey, Known>; listeners: Set<() => void>; clock: number };

const stores = new WeakMap<object, Store>();

function storeOf(client: object): Store {
  let store = stores.get(client);
  if (!store) {
    store = { spaces: new Map(), listeners: new Set(), clock: 0 };
    stores.set(client, store);
  }
  return store;
}

function knownOf(store: Store, key: TrashKey): Known {
  let known = store.spaces.get(key);
  if (!known) {
    known = { base: null, at: 0, moves: [] };
    store.spaces.set(key, known);
  }
  return known;
}

const changed = (store: Store) => {
  for (const fn of store.listeners) fn();
};

/** A read's start, for `noteTrashCount`: take it before asking the index. */
export function trashStamp(client: object): number {
  return ++storeOf(client).clock;
}

/** A read that started at `startedAt` (trashStamp) found `count` items in the space's Trash. */
export function noteTrashCount(
  client: object,
  key: TrashKey,
  count: number,
  startedAt = trashStamp(client),
): void {
  const store = storeOf(client);
  const known = knownOf(store, key);
  // An older read than the one already kept says nothing newer.
  if (known.base !== null && startedAt < known.at) return;
  const moves = known.moves.filter((m) => m.at > startedAt);
  if (known.base === count && moves.length === known.moves.length) return;
  store.spaces.set(key, { base: count, at: startedAt, moves });
  changed(store);
}

/** The Explorer moved `by` items in (+) or out (-) of the space's Trash; answers a function that takes it back (the
 *  index refused). */
export function moveTrashCount(client: object, key: TrashKey, by: number): () => void {
  const store = storeOf(client);
  const known = knownOf(store, key);
  const move: Move = { by, at: ++store.clock };
  known.moves = [...known.moves, move];
  changed(store);
  return () => {
    const now = store.spaces.get(key);
    if (!now || !now.moves.includes(move)) return;
    now.moves = now.moves.filter((m) => m !== move);
    changed(store);
  };
}

/** How many the space's Trash holds: null while no read has said and nothing has gone in. */
export function trashCountOf(client: object, key: TrashKey): number | null {
  const known = storeOf(client).spaces.get(key);
  if (!known) return null;
  const moved = known.moves.reduce((n, m) => n + m.by, 0);
  if (known.base === null) return moved > 0 ? moved : null;
  return Math.max(0, known.base + moved);
}

/** The space's Trash count (trashCountOf), heard as it changes. `key` null: none (Offline keeps its own). */
export function useTrashCount(client: object, key: TrashKey | null): number | null {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const store = storeOf(client);
      store.listeners.add(onChange);
      return () => void store.listeners.delete(onChange);
    },
    [client],
  );
  const read = () => (key === null ? null : trashCountOf(client, key));
  return useSyncExternalStore(subscribe, read, read);
}

/** Whose Trash an item goes to: its team's, else the person's own. */
export const trashKeyOfItem = (item: { teamId: string | null }): TrashKey => item.teamId ?? '';
