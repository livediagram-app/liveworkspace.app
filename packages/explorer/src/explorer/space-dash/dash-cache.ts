// A space's Dashboard answers kept for the page (liveworkspace/docs/specs/004-index/one-explorer.md "A space's
// Dashboard", "The read"), apart from the Dashboard's own chunk so a space's tab row can ask for one too: each answer
// tells the space's Trash count (data/trash-count.ts), which the Trash tab shows or hides by (Work Tracker 1716). Whether
// a space's read has settled (answered or failed) is heard too, so the Files count waits for the Dashboard's own read.

import { useCallback, useSyncExternalStore } from 'react';
import type { IndexClient, SpaceDash } from '@liveworkspace/index-client';
import { noteArchiveCount } from '../../data/archive-count';
import { noteTrashCount, trashStamp } from '../../data/trash-count';

/** At most this many spaces' answers are kept for the page. */
const DASH_CACHE_MAX = 12;
const answers = new WeakMap<IndexClient, Map<string, SpaceDash>>();

// When each answer was asked for (dashStamp): what this page took out of the Trash since is taken off its count.
const askedAt = new WeakMap<SpaceDash, number>();

/** When the read that brought `dash` started, by the Trash count's clock. */
export const dashAskedAt = (dash: SpaceDash): number => askedAt.get(dash) ?? 0;

export function remembered(client: IndexClient, key: string): SpaceDash | null {
  return answers.get(client)?.get(key) ?? null;
}

// The spaces whose Dashboard read has settled on this page, answered or failed, heard as they settle.
type Settled = { keys: Set<string>; listeners: Set<() => void> };
const settledStores = new WeakMap<IndexClient, Settled>();

function settledOf(client: IndexClient): Settled {
  let store = settledStores.get(client);
  if (!store) {
    store = { keys: new Set(), listeners: new Set() };
    settledStores.set(client, store);
  }
  return store;
}

/** A read of the space's dashboard answered or failed. */
export function noteDashSettled(client: IndexClient, key: string): void {
  const store = settledOf(client);
  if (store.keys.has(key)) return;
  store.keys.add(key);
  for (const fn of store.listeners) fn();
}

/** Whether a read of the space's dashboard has settled on this page. `key` null: none asked (Offline). */
export function useDashSettled(client: IndexClient, key: string | null): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const store = settledOf(client);
      store.listeners.add(onChange);
      return () => void store.listeners.delete(onChange);
    },
    [client],
  );
  const read = () => key !== null && settledOf(client).keys.has(key);
  return useSyncExternalStore(subscribe, read, read);
}

/** When a dashboard read started, by the Trash count's clock: take it before asking the index. */
export const dashStamp = (client: IndexClient): number => trashStamp(client);

/** What a dashboard answer says of its space: its Trash count and its Archive's (past the cap it holds at least that many). */
export function noteDash(
  client: IndexClient,
  key: string,
  dash: SpaceDash,
  startedAt: number,
): void {
  askedAt.set(dash, startedAt);
  if (dash.trash) noteTrashCount(client, key, dash.trash.count.count, startedAt);
  if (dash.archived) noteArchiveCount(client, key || null, dash.archived.count, startedAt);
  noteDashSettled(client, key);
}

// The spaces whose answer this page has asked for only to know their Trash count (useTrashTabCount, space-tabs/).
const askedForTabs = new WeakMap<IndexClient, Set<string>>();

/** Reads the space's dashboard once for the page, when nothing has yet (a page opened straight on Files, Assets, Trash
 *  or Usage): its Trash count tells the Trash tab whether to show, and the Dashboard then draws its answer at once. */
export function readDashForTabs(client: IndexClient, team: string | null): void {
  const key = team ?? '';
  if (remembered(client, key)) return;
  let asked = askedForTabs.get(client);
  if (!asked) {
    asked = new Set();
    askedForTabs.set(client, asked);
  }
  if (asked.has(key)) return;
  asked.add(key);
  const startedAt = dashStamp(client);
  client.spaceDash({ team }).then(
    (dash) => {
      noteDash(client, key, dash, startedAt);
      if (!remembered(client, key)) remember(client, key, dash);
    },
    () => {
      // The Trash tab stays hidden until another read says; the next page asks again.
      noteDashSettled(client, key);
      asked.delete(key);
    },
  );
}

export function remember(client: IndexClient, key: string, dash: SpaceDash): void {
  let cache = answers.get(client);
  if (!cache) {
    cache = new Map();
    answers.set(client, cache);
  }
  cache.delete(key);
  cache.set(key, dash);
  if (cache.size > DASH_CACHE_MAX) cache.delete(cache.keys().next().value as string);
}
