// Where an item stands, told to its app (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Where an item
// stands"): after the batch that archives an item, moves it out of Archived, sends it to the Trash or restores it, the
// app hears `{archived, trashed, at}` off the request's path, so work it does on its own clock for the item (liveplanner's
// time rules, Waits and repeating cards) stops while it is put away. Pushed, never asked: a wake costs the index nothing.
// A call that can't be delivered is tried once more about a second later, in the same waitUntil; one still undelivered is
// logged and dropped, and the app runs the item as before (fails open) and takes the next grant signed for it as its standing.

import {
  hearsSpaces,
  itemStandingPath,
  type App,
  type ItemStanding,
} from '@liveworkspace/index-client';
import { callApp, eachLimited } from './app-calls';
import type { Env } from './env';
import { spaceIdOf } from './my-work';
import type { ItemRow } from './rows';

/** The pause before the one retry of a standing call that failed. */
export const STANDING_RETRY_MS = 1_000;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function deliver(env: Env, app: App, id: string, standing: ItemStanding): Promise<void> {
  let res = await callApp(env, app, 'POST', itemStandingPath(id), standing);
  if (!res.ok) {
    // One bounded retry: a lost restore would leave the plan's rules paused until the next grant.
    await pause(STANDING_RETRY_MS);
    res = await callApp(env, app, 'POST', itemStandingPath(id), standing);
  }
  if (!res.ok) console.warn('[index] standing not delivered', { app, error: res.error });
}

type Placed = Pick<ItemRow, 'owner_id' | 'team_id'>;

/** The spaces a change to an item in `places` reaches, for an app that keeps a list of one open; nothing for any other. */
export function spacesTold(app: App, ...places: Placed[]): Pick<ItemStanding, 'spaces'> {
  if (!hearsSpaces(app)) return {};
  // Read as placed, not as archived: an archived item is still its space's.
  const ids = places.flatMap(({ owner_id, team_id }) => spaceIdOf({ owner_id, team_id }) ?? []);
  return ids.length > 0 ? { spaces: [...new Set(ids)] } : {};
}

// Files of one folder's move told at once.
const MOVED_AT_ONCE = 6;

/** Live items moved from one space to another: an app that keeps a space's list open hears it. No other is called. */
export function tellMoved(
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void,
  items: readonly { id: string; app: App; from: Placed; to: Placed }[],
  at: number,
): void {
  const told = items.flatMap(({ id, app, from, to }) => {
    const { spaces } = spacesTold(app, from, to);
    return spaces?.length === 2 ? [{ id, app, spaces }] : [];
  });
  if (told.length === 0) return;
  waitUntil(
    eachLimited(told, MOVED_AT_ONCE, ({ id, app, spaces }) =>
      deliver(env, app, id, { archived: false, trashed: false, at, spaces }).catch(() => {}),
    ),
  );
}

/** Tells `app` where item `id` stands now, in the background. The returned promise settles once the call is answered
 *  (or dropped), for a call that must follow it (an archive's revoke). */
export function tellStanding(
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void,
  app: App,
  id: string,
  standing: ItemStanding,
): Promise<void> {
  const told = deliver(env, app, id, standing).catch(() => {});
  waitUntil(told);
  return told;
}
