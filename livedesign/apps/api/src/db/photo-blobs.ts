// The photo blob store (docs/specs/031-photo/photo-store.md "What is stored where"): a photo page's tiles,
// sources and previews, stored once by content in PHOTO_BLOBS under `photo/<id>`, and the tabs that may read
// each, in the design's own SQLite (photo_blob_refs, design-room/design-schema.ts). A tab reads a blob only
// through a ref, and a ref always means the bytes were sent and checked (or carried from a tab that held them).
//
// Bytes are shared between designs, so which designs still hold a blob is kept beside the bytes: an empty
// marker object `photo-refs/<blobId>/<designId>` for each design with a ref to it. A design writes its marker
// before its first ref, and removes it once its last ref goes (its daily upkeep, or its purge); the bytes go
// when no marker is left (releaseBlobs).
//
// Taking a blob up and letting it go never cross (docs/specs/031-photo/photo-store.md "Retention"): inside one design
// by whileTaking and the release it waits for, between designs by the notice a release leaves beside the blob while it
// looks for markers, and by a ref just read for an adoption being renewed.
import { photoBlobIdsOf, PHOTO_SWEEP_GRACE_MS } from '@livedesign/photo-engine';
import { modelBlobIdsOf } from '@livedesign/model-engine';
import type { DesignEnv, Env } from '../types';
import { snapshotHeldPhotoBlobs } from './photo-blob-snapshots';

export const photoBlobKey = (id: string): string => `photo/${id}`;
const photoBlobMarkerKey = (blobId: string, designId: string): string =>
  `photo-refs/${blobId}/${designId}`;

// There while the design looks whether anyone still marks the blob, and deletes it when nobody does.
const photoBlobReleaseKey = (blobId: string, designId: string): string =>
  `photo-release/${blobId}/${designId}`;
// A notice older than this was left by a release that never finished.
const RELEASE_NOTICE_MS = 10 * 60_000;
const RELEASE_POLL_MS = 200;
const RELEASE_WAIT_MS = 15_000;

export type PhotoBlobMeta = { id: string; type: string; size: number };

const idsJson = (ids: readonly string[]) => JSON.stringify(ids);

/** Of `ids`, those the tab holds a ref to. */
export async function tabHoldsBlobs(
  env: DesignEnv,
  tabId: string,
  ids: readonly string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await env.DESIGN_DB.prepare(
    'SELECT blob_id FROM photo_blob_refs WHERE tab_id = ? AND blob_id IN (SELECT value FROM json_each(?))',
  )
    .bind(tabId, idsJson(ids))
    .all<{ blob_id: string }>();
  return new Set(rows.results.map((r) => r.blob_id));
}

// A ref half way through the sweep's grace or past it starts it over: one just answered as held is about to be named
// by a save, or taken up by another tab or design, which must find it. A young one is left, so answering writes little.
async function renewRefs(
  env: DesignEnv,
  tabIds: readonly string[],
  ids: readonly string[] | null,
): Promise<void> {
  const now = Date.now();
  await env.DESIGN_DB.prepare(
    `UPDATE photo_blob_refs SET created_at = ?1
      WHERE tab_id IN (SELECT value FROM json_each(?2)) AND created_at < ?3
        AND (?4 IS NULL OR blob_id IN (SELECT value FROM json_each(?4)))`,
  )
    .bind(now, idsJson(tabIds), now - PHOTO_SWEEP_GRACE_MS / 2, ids && idsJson(ids))
    .run();
}

/** `tabHoldsBlobs` for a caller about to name them without sending them again: the sweep leaves them another day. */
export async function tabKeepsBlobs(
  env: DesignEnv,
  tabId: string,
  ids: readonly string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  await renewRefs(env, [tabId], ids);
  return tabHoldsBlobs(env, tabId, ids);
}

/** Of `ids`, the ones the tab holds, with what they are: the source side of an adoption. The sweep leaves them another
 *  day, so they are still there once the adopting side has marked them. */
export async function heldBlobs(
  env: DesignEnv,
  tabId: string,
  ids: readonly string[],
): Promise<PhotoBlobMeta[]> {
  if (ids.length === 0) return [];
  await renewRefs(env, [tabId], ids);
  const rows = await env.DESIGN_DB.prepare(
    `SELECT blob_id, content_type, byte_size FROM photo_blob_refs
      WHERE tab_id = ? AND blob_id IN (SELECT value FROM json_each(?))`,
  )
    .bind(tabId, idsJson(ids))
    .all<{ blob_id: string; content_type: string; byte_size: number }>();
  return rows.results.map((r) => ({ id: r.blob_id, type: r.content_type, size: r.byte_size }));
}

/** The bytes the tab's refs name, for its cap. */
export async function tabPhotoBytes(env: DesignEnv, tabId: string): Promise<number> {
  const row = await env.DESIGN_DB.prepare(
    'SELECT COALESCE(SUM(byte_size), 0) AS bytes FROM photo_blob_refs WHERE tab_id = ?',
  )
    .bind(tabId)
    .first<{ bytes: number }>();
  return row?.bytes ?? 0;
}

// Of `ids`, the blobs no tab of the design holds yet: the ones it needs a marker for.
async function newToDesign(env: DesignEnv, ids: readonly string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await env.DESIGN_DB.prepare(
    'SELECT DISTINCT blob_id FROM photo_blob_refs WHERE blob_id IN (SELECT value FROM json_each(?))',
  )
    .bind(idsJson(ids))
    .all<{ blob_id: string }>();
  const held = new Set(rows.results.map((r) => r.blob_id));
  return ids.filter((id) => !held.has(id));
}

// The design's markers for blobs it is about to hold, before the refs: a blob with a ref always has a marker.
// Answers the blobs marked now.
async function markHeld(
  env: DesignEnv,
  designId: string,
  ids: readonly string[],
): Promise<string[]> {
  const bucket = env.PHOTO_BLOBS;
  if (!bucket) return [];
  const fresh = await newToDesign(env, ids);
  await Promise.all(
    fresh.map((id) => bucket.put(photoBlobMarkerKey(id, designId), new Uint8Array())),
  );
  return fresh;
}

// ---------- Taking up while another lets go ------------------------------------------------------------------

// What each design's requests are taking up now (how many of them, by blob), and the release it has running. A design
// is one Durable Object, so this memory is all of its writers'.
const taking = new Map<string, Map<string, number>>();
const releasing = new Map<string, { ids: ReadonlySet<string>; done: Promise<unknown> }>();

/** Runs `take`, which writes the design's markers and refs for `ids`, apart from the design's own release: it waits
 *  for a release of any of them to end, and one that starts meanwhile passes them by. */
export async function whileTaking<T>(
  designId: string,
  ids: readonly string[],
  take: () => Promise<T>,
): Promise<T> {
  for (let r = releasing.get(designId); r; r = releasing.get(designId)) {
    const { ids: going, done } = r;
    if (!ids.some((id) => going.has(id))) break;
    await done;
  }
  const mine = taking.get(designId) ?? new Map<string, number>();
  taking.set(designId, mine);
  for (const id of ids) mine.set(id, (mine.get(id) ?? 0) + 1);
  try {
    return await take();
  } finally {
    for (const id of ids) {
      const left = mine.get(id)! - 1;
      if (left > 0) mine.set(id, left);
      else mine.delete(id);
    }
    if (mine.size === 0 && taking.get(designId) === mine) taking.delete(designId);
  }
}

// Waits until no design is releasing any of `ids`, which this one has just marked: a release that began before the
// mark may still delete the bytes, so they are written after it; one that begins later sees the mark and keeps them.
async function releasesOver(env: Env, ids: readonly string[]): Promise<void> {
  const bucket = env.PHOTO_BLOBS!;
  const until = Date.now() + RELEASE_WAIT_MS;
  let left = [...ids];
  for (;;) {
    const notices = await Promise.all(
      left.map((id) => bucket.list({ prefix: photoBlobReleaseKey(id, '') })),
    );
    left = left.filter((_, i) =>
      notices[i]!.objects.some((n) => Date.now() - n.uploaded.getTime() < RELEASE_NOTICE_MS),
    );
    if (left.length === 0) return;
    // The client keeps the pixels and sends them again.
    if (Date.now() > until) throw new Error('photo_blob_releasing');
    await new Promise((resolve) => setTimeout(resolve, RELEASE_POLL_MS));
  }
}

/** An upload's blobs stored for the tab: the design's markers, then the bytes, then the refs, so a failure part-way
 *  leaves bytes no ref names, never a ref with nothing behind it. The bytes are written every time, even when another
 *  design stored them first: they are in hand. False, and nothing kept, when the tab's `cap` refuses them. */
export async function storeBlobs(
  env: DesignEnv,
  designId: string,
  tabId: string,
  blobs: readonly (PhotoBlobMeta & { bytes: Uint8Array })[],
  cap: number | null,
): Promise<boolean> {
  const ids = blobs.map((b) => b.id);
  const stored = await whileTaking(designId, ids, async () => {
    const fresh = await markHeld(env, designId, ids);
    if (fresh.length > 0) await releasesOver(env, fresh);
    await Promise.all(
      blobs.map((b) =>
        env.PHOTO_BLOBS!.put(photoBlobKey(b.id), b.bytes, {
          httpMetadata: { contentType: b.type },
        }),
      ),
    );
    const metas = blobs.map(({ id, type, size }) => ({ id, type, size }));
    return recordBlobs(env, designId, tabId, metas, Date.now(), cap);
  });
  if (!stored) await releaseUnheld(env, designId, ids);
  return stored;
}

/**
 * The tab's refs to `blobs`, after the design's markers. A ref made again is renewed: the blob was just named,
 * so the sweep's grace starts over. With a `cap`, the refs are written only when the tab's bytes and the blobs it
 * does not hold yet stay within it, checked in the same statement that writes them, so two batches checked at
 * once never take the tab past it together (docs/specs/031-photo/photo-store.md "Checks"). False when the cap
 * refused them.
 */
export async function recordBlobs(
  env: DesignEnv,
  designId: string,
  tabId: string,
  blobs: readonly PhotoBlobMeta[],
  now = Date.now(),
  cap: number | null = null,
): Promise<boolean> {
  if (blobs.length === 0) return true;
  await markHeld(
    env,
    designId,
    blobs.map((b) => b.id),
  );
  const written = await env.DESIGN_DB.prepare(
    `INSERT INTO photo_blob_refs (tab_id, blob_id, created_at, content_type, byte_size)
     SELECT ?1, value ->> '$.id', ?2, value ->> '$.type', value ->> '$.size' FROM json_each(?3)
      WHERE ?4 IS NULL
         OR (SELECT COALESCE(SUM(byte_size), 0) FROM photo_blob_refs WHERE tab_id = ?1)
          + (SELECT COALESCE(SUM(j.value ->> '$.size'), 0) FROM json_each(?3) AS j
              WHERE NOT EXISTS (SELECT 1 FROM photo_blob_refs AS r
                                 WHERE r.tab_id = ?1 AND r.blob_id = j.value ->> '$.id')) <= ?4
     ON CONFLICT (tab_id, blob_id) DO UPDATE SET created_at = excluded.created_at`,
  )
    .bind(tabId, now, JSON.stringify(blobs), cap)
    .run();
  return cap === null || (written.meta.changes ?? 0) > 0;
}

/** A blob's content type, when the tab holds a ref to it. */
export async function blobForTab(
  env: DesignEnv,
  tabId: string,
  id: string,
): Promise<{ contentType: string } | null> {
  const row = await env.DESIGN_DB.prepare(
    'SELECT content_type FROM photo_blob_refs WHERE tab_id = ? AND blob_id = ?',
  )
    .bind(tabId, id)
    .first<{ content_type: string }>();
  return row ? { contentType: row.content_type } : null;
}

/** Every blob each of `tabIds` holds, for a copy: carried under the copy's tab ids. */
export async function blobRefsOfTabs(
  env: DesignEnv,
  tabIds: readonly string[],
): Promise<(PhotoBlobMeta & { tabId: string })[]> {
  if (tabIds.length === 0) return [];
  await renewRefs(env, tabIds, null);
  const rows = await env.DESIGN_DB.prepare(
    `SELECT tab_id, blob_id, content_type, byte_size FROM photo_blob_refs
      WHERE tab_id IN (SELECT value FROM json_each(?))`,
  )
    .bind(idsJson(tabIds))
    .all<{ tab_id: string; blob_id: string; content_type: string; byte_size: number }>();
  return rows.results.map((r) => ({
    tabId: r.tab_id,
    id: r.blob_id,
    type: r.content_type,
    size: r.byte_size,
  }));
}

// ---------- Letting go --------------------------------------------------------------------------------------

// The most keys one R2 delete takes, and the blobs looked at together: few enough that a blob found unheld is deleted
// at once, before another design could take it up.
const R2_DELETE_MAX = 1000;
const RELEASE_CHUNK = 50;

const chunksOf = <T>(list: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) =>
    list.slice(i * size, (i + 1) * size),
  );

// The blobs of `ids` no tab of the design holds and none of its requests is taking up, released; how many went from
// the bucket. A request that begins to take one of them up waits for this to end (whileTaking).
async function releaseUnheld(
  env: DesignEnv,
  designId: string,
  ids: readonly string[],
): Promise<number> {
  // One at a time: two would each forget the other's ids.
  for (let r = releasing.get(designId); r; r = releasing.get(designId)) await r.done;
  const going = ids.filter((id) => !taking.get(designId)?.has(id));
  if (going.length === 0) return 0;
  const run = letGo(env, going).then((unheld) => releaseBlobs(env, designId, unheld));
  const entry = { ids: new Set(going), done: run.catch(() => {}) };
  releasing.set(designId, entry);
  try {
    return await run;
  } finally {
    releasing.delete(designId);
  }
}

// Blobs a design no longer holds: its markers go, then each blob no design marks any more is deleted. A failure
// is logged and leaves bytes behind, never a ref without bytes. Another design taking one of them up at this moment is
// either seen by its marker, which it writes before it looks for the notice, or sees the notice and writes the bytes
// after it is gone (releasesOver). In batches: a photo worked on for a while holds
// thousands of tiles, and R2 refuses a delete of more than 1000 keys whole.
export async function releaseBlobs(
  env: Env,
  designId: string,
  ids: readonly string[],
): Promise<number> {
  const bucket = env.PHOTO_BLOBS;
  if (!bucket || ids.length === 0) return 0;
  let deleted = 0;
  try {
    for (const batch of chunksOf(ids, R2_DELETE_MAX))
      await bucket.delete(batch.map((id) => photoBlobMarkerKey(id, designId)));
    for (const batch of chunksOf(ids, RELEASE_CHUNK)) {
      try {
        const held = await Promise.all(
          batch.map(async (id) => {
            await bucket.put(photoBlobReleaseKey(id, designId), new Uint8Array());
            return bucket.list({ prefix: `photo-refs/${id}/`, limit: 1 });
          }),
        );
        const free = batch.filter((_, i) => held[i]!.objects.length === 0);
        if (free.length > 0) await bucket.delete(free.map(photoBlobKey));
        deleted += free.length;
      } finally {
        await bucket.delete(batch.map((id) => photoBlobReleaseKey(id, designId)));
      }
    }
  } catch (err) {
    console.error('[photo-blobs] release failed', {
      designId,
      count: ids.length,
      deleted,
      err: String(err),
    });
  }
  return deleted;
}

// The design's part of the photo sweep (docs/specs/031-photo/photo-store.md "Retention"), in its daily upkeep:
// each tab's refs older than a day that neither its saved body nor a kept snapshot names go (a tab that is gone
// keeps only what a snapshot names), then the blobs the design no longer holds at all are released. Bounded per run:
// the tabs in order, the next PHOTO_SWEEP_TABS of them each day, round and round, so every tab gets its turn however
// many hold old refs they still name.
export const PHOTO_SWEEP_TABS = 200;
const DAY_MS = 86_400_000;

type PhotoSweepResult = { refs: number; blobs: number };

export async function sweepDesignPhotoBlobs(
  env: DesignEnv,
  designId: string,
  now: number,
): Promise<PhotoSweepResult> {
  const cutoff = now - PHOTO_SWEEP_GRACE_MS;
  const db = env.DESIGN_DB;
  const due = await db
    .prepare('SELECT COUNT(DISTINCT tab_id) AS tabs FROM photo_blob_refs WHERE created_at < ?')
    .bind(cutoff)
    .first<{ tabs: number }>();
  const turns = Math.max(1, Math.ceil((due?.tabs ?? 0) / PHOTO_SWEEP_TABS));
  const turn = Math.floor(now / DAY_MS) % turns;
  const tabs = await db
    .prepare(
      `SELECT DISTINCT tab_id FROM photo_blob_refs WHERE created_at < ?
        ORDER BY tab_id LIMIT ? OFFSET ?`,
    )
    .bind(cutoff, PHOTO_SWEEP_TABS, turn * PHOTO_SWEEP_TABS)
    .all<{ tab_id: string }>();
  const dropped = new Set<string>();
  let refs = 0;
  if (tabs.results.length === 0) return { refs, blobs: 0 };
  // What a kept snapshot names stays, in every tab, a gone one too: a revert puts its tabs back under their own
  // ids and reads their pixels through these refs (photo-blob-snapshots.ts). Read before any ref is dropped.
  const kept = await snapshotHeldPhotoBlobs(env, designId);
  for (const { tab_id: tabId } of tabs.results) {
    const row = await db
      .prepare('SELECT t.data FROM tabs t JOIN design_tabs dt ON dt.tab_id = t.id WHERE t.id = ?')
      .bind(tabId)
      .first<{ data: string }>();
    let live: Set<string>;
    if (!row) {
      live = new Set();
    } else {
      try {
        // Its photos' pictures and its model pages' meshes.
        const tab = JSON.parse(row.data) as { photos?: unknown; models?: unknown };
        live = new Set([...photoBlobIdsOf(tab), ...modelBlobIdsOf(tab)]);
      } catch {
        // A body that does not parse keeps every blob: bytes kept, never a broken photo.
        console.error('[photo-blobs] sweep: tab body unreadable', { designId, tabId });
        continue;
      }
    }
    const gone = await db
      .prepare(
        `DELETE FROM photo_blob_refs WHERE tab_id = ? AND created_at < ?
           AND blob_id NOT IN (SELECT value FROM json_each(?)) RETURNING blob_id`,
      )
      .bind(tabId, cutoff, JSON.stringify([...live, ...kept]))
      .all<{ blob_id: string }>();
    refs += gone.results.length;
    for (const r of gone.results) dropped.add(r.blob_id);
  }
  return { refs, blobs: await releaseUnheld(env, designId, [...dropped]) };
}

// Of `ids`, the ones no tab of the design holds any more.
async function letGo(env: DesignEnv, ids: readonly string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const still = await env.DESIGN_DB.prepare(
    'SELECT DISTINCT blob_id FROM photo_blob_refs WHERE blob_id IN (SELECT value FROM json_each(?))',
  )
    .bind(idsJson(ids))
    .all<{ blob_id: string }>();
  const held = new Set(still.results.map((r) => r.blob_id));
  return ids.filter((id) => !held.has(id));
}

/** Every blob the design holds, for its purge (released after its storage is gone). */
export async function designBlobIds(env: DesignEnv): Promise<string[]> {
  const rows = await env.DESIGN_DB.prepare('SELECT DISTINCT blob_id FROM photo_blob_refs').all<{
    blob_id: string;
  }>();
  return rows.results.map((r) => r.blob_id);
}

export { markHeld as markBlobsHeld };
