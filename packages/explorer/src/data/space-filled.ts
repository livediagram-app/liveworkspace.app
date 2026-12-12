// Whether each space holds any files, as far as this page knows (liveworkspace/docs/specs/004-index/one-explorer.md
// "A space's tabs", Work Tracker 1756): a team or My Work with none shows no Dashboard tab and opens on Files. Nothing
// here asks the index: reads the page already makes say it (the Dashboard's answer, the Files list, the Files count's
// own read on another tab). Each says it with the stamp taken when it started, and an older read never overrides a
// newer one. One store per index client, so pages (and tests) never share one.

import { useCallback, useSyncExternalStore } from 'react';

/** A space's key here: a team's id, or '' for My Work. */
export type FilledKey = string;

type Known = { filled: boolean; at: number };
type Store = { spaces: Map<FilledKey, Known>; listeners: Set<() => void>; clock: number };

const stores = new WeakMap<object, Store>();

function storeOf(client: object): Store {
  let store = stores.get(client);
  if (!store) {
    store = { spaces: new Map(), listeners: new Set(), clock: 0 };
    stores.set(client, store);
  }
  return store;
}

/** A read's start, for `noteSpaceFilled`: take it before asking the index. */
export function filledStamp(client: object): number {
  return ++storeOf(client).clock;
}

/** A read that started at `startedAt` (filledStamp) found the space holding files, or none. */
export function noteSpaceFilled(
  client: object,
  key: FilledKey,
  filled: boolean,
  startedAt = filledStamp(client),
): void {
  const store = storeOf(client);
  const known = store.spaces.get(key);
  if (known && (startedAt < known.at || known.filled === filled)) {
    // An older read says nothing newer; the same answer changes nothing (but keeps the newer stamp).
    if (known.filled === filled && startedAt > known.at) known.at = startedAt;
    return;
  }
  store.spaces.set(key, { filled, at: startedAt });
  for (const fn of store.listeners) fn();
}

/** A read that would have said failed: until a read says otherwise the space is taken to hold files, so its Dashboard
 *  tab shows (with its own error) as it did before, rather than the tab row waiting for ever. */
export function noteSpaceFilledFailed(client: object, key: FilledKey): void {
  if (!storeOf(client).spaces.has(key)) noteSpaceFilled(client, key, true, 0);
}

/** Whether the space holds files: null while no read has said. */
export function spaceFilledOf(client: object, key: FilledKey): boolean | null {
  return storeOf(client).spaces.get(key)?.filled ?? null;
}

/** The space's answer (spaceFilledOf), heard as it changes. `key` null: none (Offline, which has no Dashboard). */
export function useSpaceFilled(client: object, key: FilledKey | null): boolean | null {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const store = storeOf(client);
      store.listeners.add(onChange);
      return () => void store.listeners.delete(onChange);
    },
    [client],
  );
  const read = () => (key === null ? null : spaceFilledOf(client, key));
  return useSyncExternalStore(subscribe, read, read);
}

/** What a space's root list says, loaded whole: any item says it holds files; no item and no folder says none; folders
 *  alone say nothing (their items aren't read here). */
export function rootSaysFilled(items: number, folders: number): boolean | null {
  if (items > 0) return true;
  return folders === 0 ? false : null;
}
