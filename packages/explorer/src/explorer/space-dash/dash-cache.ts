// A space's Dashboard answers kept for the page (liveworkspace/docs/specs/004-index/one-explorer.md "A space's
// Dashboard", "The read"), apart from the Dashboard's own chunk so a space's tab row can ask for one too: each answer
// tells the space's Trash count (data/trash-count.ts), which the Trash tab shows or hides by (Work Tracker 1716).

import type { IndexClient, SpaceDash } from '@liveworkspace/index-client';
import { noteTrashCount, trashStamp } from '../../data/trash-count';

/** At most this many spaces' answers are kept for the page. */
const DASH_CACHE_MAX = 12;
const answers = new WeakMap<IndexClient, Map<string, SpaceDash>>();

export function remembered(client: IndexClient, key: string): SpaceDash | null {
  return answers.get(client)?.get(key) ?? null;
}

/** What a dashboard answer says of its space's Trash count: past the cap it holds at least that many. */
export function noteTrash(
  client: IndexClient,
  key: string,
  dash: SpaceDash,
  startedAt: number,
): void {
  if (dash.trash) noteTrashCount(client, key, dash.trash.count.count, startedAt);
}

// The spaces whose answer this page has asked for only to know their Trash count (useTrashTabCount, space-tabs/hooks.ts).
const askedForTrash = new WeakMap<IndexClient, Set<string>>();

/** Reads the space's dashboard once for the page, when nothing has yet (a page opened straight on Files, Assets or
 *  Usage): its Trash count tells the Trash tab whether to show, and the Dashboard then draws its answer at once. */
export function readDashForTrash(client: IndexClient, team: string | null): void {
  const key = team ?? '';
  if (remembered(client, key)) return;
  let asked = askedForTrash.get(client);
  if (!asked) {
    asked = new Set();
    askedForTrash.set(client, asked);
  }
  if (asked.has(key)) return;
  asked.add(key);
  const startedAt = trashStamp(client);
  client.spaceDash({ team }).then(
    (dash) => {
      noteTrash(client, key, dash, startedAt);
      if (!remembered(client, key)) remember(client, key, dash);
    },
    () => {
      // The tab stays hidden until another read says; the next page asks again.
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
