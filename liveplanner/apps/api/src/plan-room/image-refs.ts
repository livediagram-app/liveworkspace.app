// Which pictures a plan's cards hold, told to liveworkspace's media service (docs/specs/026-plan/items.md "Images in
// use"; liveworkspace/docs/specs/006-media/media.md "References"), so its daily sweep never takes a picture in use and
// can take one no card holds any more. The set is every picture in a card's Attachments, and every Image field value
// (one id, or each id of a Several Images field's list) the plan holds a grant for (image-grants.ts).
//
// The plan's triggers (IMAGE_REFS_SCHEMA) queue one `images` key in the outbox on a card write that could change the
// set: a card made, changed or deleted while the plan holds a grant or the card holds attachments. The outbox's drain
// (plan-outbox.ts) works the set out and sends it only when it differs from the last one sent (`media_refs`), so a
// busy board costs one read a minute at most and a send only when its pictures change.

import { MEDIA_REFS_SYNC_MAX } from '@liveworkspace/media';
import {
  candidateImageFinder,
  createSnapshotImageReaders,
} from '@liveworkspace/api-kit/snapshot-image-refs';
import { mediaClient } from '../media';
import type { PlanEnv } from '../types';

// The outbox kind, beside the index's (tab, summary, edit).
export const IMAGES_OUTBOX_KIND = 'images';

// Its own schema step (plan-schema.ts V11). Every statement is IF NOT EXISTS, so it runs again harmlessly. Its last
// statement queues a report for a plan that already holds a grant (Image fields uploaded before this step), so their
// pictures are counted on the plan's first wake.
//
// The trigger's LIKE is a prefilter on the JSON text (a description naming "attachments" queues a drain that finds
// nothing new); the grant check is a key lookup.
export const IMAGE_REFS_SCHEMA = `
CREATE TABLE IF NOT EXISTS media_refs (
  plan_id TEXT NOT NULL PRIMARY KEY,
  images  TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS outbox_images_insert AFTER INSERT ON items
WHEN NEW.fields LIKE '%"attachments"%'
  OR EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = NEW.plan_id)
BEGIN
  DELETE FROM outbox WHERE plan_id = NEW.plan_id AND kind = 'images' AND key = '';
  INSERT INTO outbox (plan_id, kind, key) VALUES (NEW.plan_id, 'images', '');
END;
CREATE TRIGGER IF NOT EXISTS outbox_images_update AFTER UPDATE OF fields ON items
WHEN NEW.fields LIKE '%"attachments"%' OR OLD.fields LIKE '%"attachments"%'
  OR EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = NEW.plan_id)
BEGIN
  DELETE FROM outbox WHERE plan_id = NEW.plan_id AND kind = 'images' AND key = '';
  INSERT INTO outbox (plan_id, kind, key) VALUES (NEW.plan_id, 'images', '');
END;
CREATE TRIGGER IF NOT EXISTS outbox_images_delete AFTER DELETE ON items
WHEN OLD.fields LIKE '%"attachments"%'
  OR EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = OLD.plan_id)
BEGIN
  DELETE FROM outbox WHERE plan_id = OLD.plan_id AND kind = 'images' AND key = '';
  INSERT INTO outbox (plan_id, kind, key) VALUES (OLD.plan_id, 'images', '');
END;
INSERT OR IGNORE INTO outbox (plan_id, kind, key)
  SELECT plan_id, 'images', '' FROM card_image_grants LIMIT 1;
`;

// A Form tab's pictures (docs/specs/030-forms/forms.md "Cover", "Content blocks"): its cover's and each picture
// block's `imageId`, in the tab's stored JSON. Its own schema step (plan-schema.ts V38): a tab whose data names a
// picture, before or after a write, queues the plan's `images` key, as a card write does, and so does a tab leaving
// the plan. `instr` is a prefilter on the JSON text; the drain reads the ids themselves.
export const FORM_IMAGE_REFS_SCHEMA = `
CREATE TRIGGER IF NOT EXISTS outbox_images_tab_update AFTER UPDATE OF data ON tabs
WHEN instr(NEW.data, '"imageId"') > 0 OR instr(OLD.data, '"imageId"') > 0
BEGIN
  DELETE FROM outbox WHERE (plan_id, kind, key) IN (SELECT plan_id, 'images', '' FROM plan_tabs WHERE tab_id = NEW.id);
  INSERT INTO outbox (plan_id, kind, key) SELECT plan_id, 'images', '' FROM plan_tabs WHERE tab_id = NEW.id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_images_tab_insert AFTER INSERT ON plan_tabs
WHEN EXISTS (SELECT 1 FROM tabs WHERE id = NEW.tab_id AND instr(data, '"imageId"') > 0)
BEGIN
  DELETE FROM outbox WHERE plan_id = NEW.plan_id AND kind = 'images' AND key = '';
  INSERT INTO outbox (plan_id, kind, key) VALUES (NEW.plan_id, 'images', '');
END;
CREATE TRIGGER IF NOT EXISTS outbox_images_tab_delete AFTER DELETE ON plan_tabs
WHEN EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = OLD.plan_id)
BEGIN
  DELETE FROM outbox WHERE plan_id = OLD.plan_id AND kind = 'images' AND key = '';
  INSERT INTO outbox (plan_id, kind, key) VALUES (OLD.plan_id, 'images', '');
END;
`;

// Which cards a read takes: every one (what a copy carries, what a grant serves), those outside the Trash (the
// plan's own report), or those in it (the held id's, below).
export type PlacedCards = 'all' | 'live' | 'trashed';

const TRASH_STATUS_SQL = `json_extract(items.fields, '$.status') = 'trash'`;
const CARDS_SQL: Record<PlacedCards, string> = {
  all: '',
  live: `AND NOT COALESCE(${TRASH_STATUS_SQL}, 0)`,
  trashed: `AND COALESCE(${TRASH_STATUS_SQL}, 0)`,
};

// The query: ?1 the plan; `scoped` keeps it to the cards ?2 names (a JSON list of item ids), as a tab-scoped copy
// takes them (image-grants.ts copiedImageGrants). `which` keeps it to the cards outside or inside the Trash; the Form
// tabs' pictures are read with every card and with the live ones, never with the Trash's.
export function placedImagesSql(scoped: boolean, which: PlacedCards = 'all'): string {
  const cards = `${scoped ? 'AND items.id IN (SELECT value FROM json_each(?2))' : ''} ${CARDS_SQL[which]}`;
  return `SELECT id FROM (
       SELECT json_extract(a.value, '$.id') AS id
         FROM items, json_each(items.fields, '$.attachments') AS a
        WHERE items.plan_id = ?1 ${cards} AND items.fields LIKE '%"attachments"%'
       UNION
       SELECT f.value AS id
         FROM items, json_each(items.fields) AS f
        WHERE items.plan_id = ?1 ${cards}
          AND EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = ?1)
          AND f.type = 'text'
          AND f.value IN (SELECT image_id FROM card_image_grants WHERE plan_id = ?1)
       UNION
       SELECT v.value AS id
         FROM items, json_each(items.fields) AS f,
              json_each(CASE WHEN f.type = 'array' THEN f.value ELSE '[]' END) AS v
        WHERE items.plan_id = ?1 ${cards}
          AND EXISTS (SELECT 1 FROM card_image_grants WHERE plan_id = ?1)
          AND f.type = 'array'
          AND v.type = 'text'
          AND v.value IN (SELECT image_id FROM card_image_grants WHERE plan_id = ?1)
       ${scoped || which === 'trashed' ? '' : FORM_IMAGES_UNION}
     ) WHERE typeof(id) = 'text' ORDER BY id`;
}

// Every Form tab's pictures the plan holds a grant for (its cover's and picture blocks' `imageId`): a scoped copy
// takes cards only, so the union is the whole plan's.
const FORM_IMAGES_UNION = `UNION
       SELECT j.value AS id
         FROM plan_tabs, tabs, json_tree(tabs.data) AS j
        WHERE plan_tabs.plan_id = ?1 AND tabs.id = plan_tabs.tab_id
          AND instr(tabs.data, '"imageId"') > 0
          AND j.key = 'imageId' AND j.type = 'text'
          AND j.value IN (SELECT image_id FROM card_image_grants WHERE plan_id = ?1)`;

// Every card of the plan outside the Trash, and its Form tabs: what the media report reads.
export const PLACED_IMAGES_SQL = placedImagesSql(false, 'live');
// The cards in the Trash: what the plan reports under its held id.
const TRASHED_IMAGES_SQL = placedImagesSql(false, 'trashed');

// The pictures the plan's cards hold now, sorted: each Attachments entry's id (only cards whose JSON names the field
// are parsed), and each text field value, or text inside a list field's value (a Several Images field's ids), the
// plan holds a grant for (read only when it holds any). `which` 'live' leaves the Trash out, 'trashed' reads it alone.
export async function placedImageIds(
  env: PlanEnv,
  planId: string,
  which: Exclude<PlacedCards, 'all'> = 'live',
): Promise<string[]> {
  const sql = which === 'live' ? PLACED_IMAGES_SQL : TRASHED_IMAGES_SQL;
  const rows = await env.PLAN_DB.prepare(sql).bind(planId).all<{ id: string }>();
  return rows.results.map((r) => r.id);
}

// What a copy's media_refs row says before its first report lands (plan-copy.ts importPlanCopy): no real set (a JSON
// list) equals it, so the copy's first report always sends, and its purge always tells the service it holds none.
export const UNCONFIRMED_REFS = '"unconfirmed"';

// The id the plan reports the pictures only its Trash holds under (docs/specs/026-plan/items.md "Images in use";
// liveworkspace/docs/specs/006-media/media.md "Held pictures"): the media service keeps them, as any reference, so a
// restore finds them, but no index item has the id, so the Assets page's Used In names no use for them. Letters,
// digits, `-` and `_` only, as the index's lookup takes.
export const HELD_ID_SUFFIX = '_trash';
export const heldIdOf = (planId: string): string => `${planId}${HELD_ID_SUFFIX}`;

// What a plan never reported says (media_refs holds no row): '[]', unless an upload already claimed a picture for it
// at the service (each upload records a grant here), when its first report is owed, even of nothing, so no claim is
// left behind to keep a picture "used in" the plan (Work Tracker 1904). The copy's sentinel equals no real set.
async function neverSent(env: PlanEnv, planId: string): Promise<string> {
  const granted = await env.PLAN_DB.prepare(
    'SELECT 1 AS present FROM card_image_grants WHERE plan_id = ? LIMIT 1',
  )
    .bind(planId)
    .first<{ present: number }>();
  return granted ? UNCONFIRMED_REFS : '[]';
}

// The key an `images` row carries for the one-off tidy of pictures left behind before Work Tracker 1904 (schema step
// 51, noteLeftBehindImages): the drain that sends the report notes them too.
export const LEFT_BEHIND_KEY = 'left-behind';
// A grant younger than this is never noted as left behind: its card write may still be on its way.
export const LEFT_BEHIND_AGE_MS = 60 * 60 * 1000;

// A grant recorded (an upload for the plan, which claims its picture at the service at once, or the same picture
// uploaded again, which claims it again) owes the plan a report even when its set comes out unchanged: a card made,
// given the picture, trashed and deleted between two reports leaves the set as it was, and without a report the claim
// would stay, keeping the picture "used in" the plan and its release refused (Work Tracker 1904). `owed` counts the
// grants since the last report; the report that lands takes off what it read.
const OWE_REPORT = (row: 'NEW') => `
  UPDATE media_refs SET owed = owed + 1 WHERE plan_id = ${row}.plan_id;
  DELETE FROM outbox WHERE plan_id = ${row}.plan_id AND kind = 'images' AND key = '';
  INSERT INTO outbox (plan_id, kind, key) VALUES (${row}.plan_id, 'images', '');`;
const GRANT_OWES_REPORT_SCHEMA = `
CREATE TRIGGER IF NOT EXISTS media_refs_owed_grant_insert AFTER INSERT ON card_image_grants
BEGIN ${OWE_REPORT('NEW')}
END;
CREATE TRIGGER IF NOT EXISTS media_refs_owed_grant_update AFTER UPDATE OF created_at ON card_image_grants
BEGIN ${OWE_REPORT('NEW')}
END;
`;

// Schema step 52: the count of grants each report owes, and the triggers that keep it. Asks before its ALTER, so it is
// safe however far a room got.
export function grantOwesReportStep(
  exec: (query: string) => { toArray(): Record<string, unknown>[] },
) {
  const have = new Set(
    exec('PRAGMA table_info(media_refs)')
      .toArray()
      .map((c) => String(c.name)),
  );
  if (!have.has('owed')) exec('ALTER TABLE media_refs ADD COLUMN owed INTEGER NOT NULL DEFAULT 0');
  exec(GRANT_OWES_REPORT_SCHEMA);
}

/** The plan owes the media service a report (a release it asked was refused while the plan holds the picture no
 *  more: its claim may still stand), so the next drain sends one even when its set is unchanged. */
export async function oweImageReport(env: Pick<PlanEnv, 'PLAN_DB'>, planId: string): Promise<void> {
  await env.PLAN_DB.batch([
    env.PLAN_DB.prepare('UPDATE media_refs SET owed = owed + 1 WHERE plan_id = ?').bind(planId),
    env.PLAN_DB.prepare(
      "DELETE FROM outbox WHERE plan_id = ? AND kind = 'images' AND key = ''",
    ).bind(planId),
    env.PLAN_DB.prepare("INSERT INTO outbox (plan_id, kind, key) VALUES (?, 'images', '')").bind(
      planId,
    ),
  ]);
}

// Schema step 51: a fresh report for a plan holding a grant (its first, owed, now sends), with the tidy below. Asks
// before its ALTER, so it is safe however far a room got.
export function imageRefsHeldStep(
  exec: (query: string) => { toArray(): Record<string, unknown>[] },
) {
  const have = new Set(
    exec('PRAGMA table_info(media_refs)')
      .toArray()
      .map((c) => String(c.name)),
  );
  if (!have.has('held')) exec("ALTER TABLE media_refs ADD COLUMN held TEXT NOT NULL DEFAULT '[]'");
  exec(`INSERT OR IGNORE INTO outbox (plan_id, kind, key)
          SELECT plan_id, 'images', '${LEFT_BEHIND_KEY}' FROM card_image_grants LIMIT 1`);
}

// Every picture the plan holds a grant for, uploaded over LEFT_BEHIND_AGE_MS ago, that no card (the Trash's too) and
// no Form tab holds: what a card deleted for good left behind while its release could not land (Work Tracker 1904).
// Each is noted for release as a removed picture is (image-release.ts): it waits its grace, and the release checks
// again that nothing in the plan names it, and the service that nothing anywhere does. One statement; answers how
// many it noted.
export async function noteLeftBehindImages(
  env: Pick<PlanEnv, 'PLAN_DB'>,
  planId: string,
  now: number,
): Promise<number> {
  const res = await env.PLAN_DB.prepare(
    `INSERT INTO image_releases (plan_id, image_id, due_at, attempts)
     SELECT plan_id, image_id, NULL, 0 FROM card_image_grants
      WHERE plan_id = ?1 AND created_at < ?2
        AND image_id NOT IN (${placedImagesSql(false, 'all')})
     ON CONFLICT (plan_id, image_id) DO NOTHING`,
  )
    .bind(planId, now - LEFT_BEHIND_AGE_MS)
    .run();
  return res.meta?.changes ?? 0;
}

// The pictures the plan's kept snapshots name (docs/specs/013-workspace/snapshots.md "Pictures it holds";
// liveworkspace/docs/specs/014-snapshots/snapshots.md "Pictures a snapshot holds", blueprint SN43). A plan file names
// a picture as a bare id (an Attachments entry's, an Image field's value, a Form picture's), so only the ids the plan
// could hold count: those it holds a grant for, and those it last reported. Read once per snapshot, by the push.
export const { scanSnapshotImages, keptSnapshotImageIds } = createSnapshotImageReaders(
  (env: PlanEnv) => env.PLAN_DB,
  async (env, planId) => {
    const rows = await env.PLAN_DB.prepare(
      `SELECT image_id AS id FROM card_image_grants WHERE plan_id = ?1
       UNION
       SELECT j.value FROM media_refs m, json_each(m.images) j
        WHERE m.plan_id = ?1 AND substr(m.images, 1, 1) = '[' AND j.type = 'text'`,
    )
      .bind(planId)
      .all<{ id: string }>();
    return candidateImageFinder(rows.results.map((r) => r.id));
  },
);

// What the plan last reported: its own set and its held id's (JSON lists), or null when it never reported.
async function lastSent(
  env: PlanEnv,
  planId: string,
): Promise<{ images: string; held: string; owed: number } | null> {
  return env.PLAN_DB.prepare('SELECT images, held, owed FROM media_refs WHERE plan_id = ?')
    .bind(planId)
    .first<{ images: string; held: string; owed: number }>();
}

// Report the plan's set when it changed since the last report. Answers whether it sent one. Without the media
// service there is nobody to tell (the key is done). Throws when the service refuses, so the drain keeps the key and
// retries.
export async function pushImageRefs(env: PlanEnv, planId: string): Promise<boolean> {
  const media = mediaClient(env);
  if (!media) return false;
  const placed = await placedImageIds(env, planId, 'live');
  // The pictures the kept snapshots name count too, after the cards' own, so a revert never meets a swept picture.
  // Scanned before the set is stored, so a picture the last report named is still a candidate.
  await scanSnapshotImages(env, planId);
  const images = [...new Set([...placed, ...(await keptSnapshotImageIds(env, planId))])].sort();
  // What only the Trash holds goes under the plan's held id: kept for a restore, never a use.
  const shown = new Set(images);
  const held = (await placedImageIds(env, planId, 'trashed')).filter((id) => !shown.has(id));
  const set = JSON.stringify(images);
  const heldSet = JSON.stringify(held);
  const before = await lastSent(env, planId);
  const beforeImages = before?.images ?? (await neverSent(env, planId));
  const beforeHeld = before?.held ?? '[]';
  // Never sent and nothing to say: a plan that never held a picture tells the service nothing.
  const owed = before?.owed ?? 0;
  if (set === beforeImages && heldSet === beforeHeld && owed === 0) return false;
  if (images.length + held.length > MEDIA_REFS_SYNC_MAX) {
    // Past what one sync carries for a plan. Sending part of the set would drop the rest's references, so it
    // sends nothing: the service keeps what it last had for the plan, and each upload's own claim, and the sweep
    // takes nothing of this plan's until it is back under the cap.
    console.error('[media] a plan holds more pictures than one sync carries; not reported', {
      planId,
      images: images.length + held.length,
    });
    return false;
  }
  // Never `complete`: plans report one by one as they wake, so liveplanner never knows it has sent every plan. Each
  // picture is claimed for its plan at upload instead, so a plan that has not reported keeps all of its pictures
  // (liveworkspace/docs/specs/006-media/media.md "References"). The held id goes only once it has held one.
  const reports = [{ document: planId, images }];
  if (heldSet !== '[]' || beforeHeld !== '[]')
    reports.push({ document: heldIdOf(planId), images: held });
  const sent = await media.syncRefs({ documents: reports });
  if (!sent.ok) throw new Error(`media refs sync failed: ${sent.status}`);
  await env.PLAN_DB.prepare(
    `INSERT INTO media_refs (plan_id, images, held) VALUES (?1, ?2, ?3)
       ON CONFLICT (plan_id) DO UPDATE SET images = excluded.images, held = excluded.held,
         owed = MAX(media_refs.owed - ?4, 0)`,
  )
    .bind(planId, set, heldSet, owed)
    .run();
  return true;
}

// A purged plan holds nothing: the service is told so, when it was ever told the plan held something, or a copy's
// first report was still owed (UNCONFIRMED_REFS), or an upload claimed a picture for a plan that never reported.
// `images` is what was last sent (read before the purge drops the table), `held` its held id's. `claims` are
// the copies it vouched for whose notes were not sent yet: they go with it, so a copy keeps its pictures after its
// source is gone. Without the service there is nobody to tell.
// Set just before the plan is taken offline (routes/project-index-routes.ts): its cards, pictures included, go on
// in the browser, so the purge that follows keeps every reference at the media service (docs/specs/026-plan/items.md
// "Offline plans"). The purge's deleteAll drops the key with everything else.
export const KEEP_IMAGES_ON_PURGE_KEY = 'purge-keeps-images';

export async function forgetImageRefs(
  env: Pick<PlanEnv, 'MEDIA_KEY' | 'MEDIA_URL'>,
  planId: string,
  images: string | null,
  claims: readonly { document: string; images: string[] }[] = [],
  held: string | null = null,
): Promise<void> {
  const media = mediaClient(env);
  const told = images !== null && images !== '[]';
  const heldTold = held !== null && held !== '[]';
  if (!media || (!told && !heldTold && claims.length === 0)) return;
  const sent = await media.syncRefs({
    documents: [
      ...(told ? [{ document: planId, images: [] }] : []),
      ...(heldTold ? [{ document: heldIdOf(planId), images: [] }] : []),
    ],
    ...(claims.length > 0 ? { pending: claims.slice(0, MEDIA_REFS_SYNC_MAX - 2) } : {}),
  });
  if (!sent.ok) throw new Error(`media refs sync failed: ${sent.status}`);
}
