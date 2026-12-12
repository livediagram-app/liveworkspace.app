// A space's Dashboard answers kept for the page (liveworkspace/docs/specs/004-index/one-explorer.md "A space's
// Dashboard", "The read"), apart from the Dashboard's own chunk so a space's tab row can ask for one too: each answer
// tells the space's Trash count (data/trash-count.ts), which the Trash tab shows or hides by (Work Tracker 1716), and
// whether the space holds any files (data/space-filled.ts), which the Dashboard tab shows or hides by (Work Tracker 1756).

import type { IndexClient, SpaceDash } from '@liveworkspace/index-client';
import { filledStamp, noteSpaceFilled, noteSpaceFilledFailed } from '../../data/space-filled';
import { noteTrashCount, trashStamp } from '../../data/trash-count';

/** At most this many spaces' answers are kept for the page. */
const DASH_CACHE_MAX = 12;
const answers = new WeakMap<IndexClient, Map<string, SpaceDash>>();

export function remembered(client: IndexClient, key: string): SpaceDash | null {
  return answers.get(client)?.get(key) ?? null;
}

/** When a dashboard read started, by each store's clock: take it before asking the index. */
export type DashStamps = { trash: number; filled: number };
export const dashStamps = (client: IndexClient): DashStamps => ({
  trash: trashStamp(client),
  filled: filledStamp(client),
});

/** What a dashboard answer says of its space: its Trash count (past the cap it holds at least that many) and whether it
 *  holds any live items. */
export function noteDash(
  client: IndexClient,
  key: string,
  dash: SpaceDash,
  startedAt: DashStamps,
): void {
  if (dash.trash) noteTrashCount(client, key, dash.trash.count.count, startedAt.trash);
  noteSpaceFilled(client, key, dash.items.count > 0, startedAt.filled);
}

// The spaces whose answer this page has asked for only to know their Trash count and whether they hold files
// (useTrashTabCount and SpaceTabs, space-tabs/).
const askedForTabs = new WeakMap<IndexClient, Set<string>>();

/** Reads the space's dashboard once for the page, when nothing has yet (a page opened straight on Files, Assets, Trash
 *  or Usage): its Trash count tells the Trash tab whether to show, its items whether the Dashboard tab does, and the
 *  Dashboard then draws its answer at once. */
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
  const startedAt = dashStamps(client);
  client.spaceDash({ team }).then(
    (dash) => {
      noteDash(client, key, dash, startedAt);
      if (!remembered(client, key)) remember(client, key, dash);
    },
    () => {
      // The Trash tab stays hidden until another read says, and the Dashboard tab shows as it did; the next page asks
      // again.
      noteSpaceFilledFailed(client, key);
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
