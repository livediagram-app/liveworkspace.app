// Files follow their items (liveworkspace/docs/specs/006-media/files.md "Following the item"). Where a file is, is the
// index's to say; whose File Storage it counts against is kept here, and is set from that: as the index says files moved
// (picture-moves/run.ts reads the same list), and once a day for the ones looked at longest ago, so whatever was missed
// comes right. The same run clears what was uploaded and never became an item. It asks first, and an index that does not
// answer changes nothing.

import { galleryKey, teamGalleryOwner } from '@liveworkspace/media';
import type { Env } from '../env';
import { doorsOf, filePlacesOf, type Doors, type Place } from '../picture-moves/ask';
import { clearDrops, dropFiles, markKept } from './store';

const DAY_MS = 24 * 60 * 60 * 1000;
/** An upload that came to nothing is kept this long: a tab left open can still try again. */
export const ABANDONED_MS = DAY_MS;
// Files looked at again a day, and uploads seen to.
const CHECK_PER_RUN = 2_000;

const ownerOf = (place: Place): string =>
  place.team ? teamGalleryOwner(place.team) : galleryKey(place.owner);

/** Sets whose storage these files count against, from where they are now. False when the index gave no answer. */
export async function placeFiles(env: Env, doors: Doors, ids: readonly string[]): Promise<boolean> {
  if (ids.length === 0) return true;
  const places = await filePlacesOf(doors, ids);
  if (!places) return false;
  const moved = [...places].map(([id, place]) => [id, ownerOf(place)]);
  if (moved.length === 0) return true;
  await env.MEDIA_DB.prepare(
    `UPDATE files SET owner = json_extract(j.value, '$[1]') FROM json_each(?) j
      WHERE files.id = json_extract(j.value, '$[0]') AND files.owner <> json_extract(j.value, '$[1]')`,
  )
    .bind(JSON.stringify(moved))
    .run();
  return true;
}

// Uploads whose item was never known to be made: made after all, they are kept; not, they go.
async function settleWaiting(env: Env, doors: Doors, now: number): Promise<number> {
  const before = now - ABANDONED_MS;
  const { results } = await env.MEDIA_DB.prepare(
    `SELECT id, state FROM files WHERE state <> 'kept' AND created_at < ? ORDER BY created_at LIMIT ${CHECK_PER_RUN}`,
  )
    .bind(before)
    .all<{ id: string; state: string }>();
  // Still on their way after a day: nothing is coming, and no item can name them.
  let dropped = await dropFiles(
    env,
    results.filter((r) => r.state === 'uploading').map((r) => r.id),
    "state = 'uploading'",
    now,
    before,
  );
  const stored = results.filter((r) => r.state === 'stored').map((r) => r.id);
  if (stored.length === 0) return dropped;
  const places = await filePlacesOf(doors, stored);
  if (!places) return dropped;
  for (const id of stored) if (places.has(id)) await markKept(env, id);
  await placeFiles(env, doors, [...places.keys()]);
  dropped += await dropFiles(
    env,
    stored.filter((id) => !places.has(id)),
    // Sent again since it was read, its item may be being made this moment: it has a day of its own again (`claimStored`).
    "state = 'stored'",
    now,
    before,
  );
  return dropped;
}

/** The daily run. Never throws. A file whose item the index has is never deleted here, whatever places it or doesn't; one
 *  whose item is gone is the index's to say (its purge is retried until it is done). */
export async function filesDaily(env: Env, now = Date.now()): Promise<void> {
  try {
    const cleared = await clearDrops(env, now);
    const doors = doorsOf(env);
    if (!doors) {
      console.info('[files] daily run skipped: no INDEX/ACCOUNTS binding or key');
      return;
    }
    const dropped = await settleWaiting(env, doors, now);
    // Every file in turn, a stretch of ids a day.
    const count = await env.MEDIA_DB.prepare(
      "SELECT COUNT(*) AS n FROM files WHERE state = 'kept'",
    ).first<{
      n: number;
    }>();
    const pages = Math.max(1, Math.ceil((count?.n ?? 0) / CHECK_PER_RUN));
    const { results } = await env.MEDIA_DB.prepare(
      "SELECT id FROM files WHERE state = 'kept' ORDER BY id LIMIT ? OFFSET ?",
    )
      .bind(CHECK_PER_RUN, CHECK_PER_RUN * (Math.floor(now / DAY_MS) % pages))
      .all<{ id: string }>();
    await placeFiles(
      env,
      doors,
      results.map((r) => r.id),
    );
    if (cleared + dropped > 0) console.info('[files] daily run', { cleared, dropped });
  } catch (error) {
    console.error('[files] daily run failed', error);
  }
}
