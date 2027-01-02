// The site's content state for its room (site-room.ts): the schema on first use, the write notes that arm the
// outbox, the drains to the index and to shared tabs' holders, the daily upkeep, the Community post's checks and
// the purge. Each takes the room it acts for.
import {
  FLUSH_IDLE_MS,
  FLUSH_RETRY_MS,
  flushAfterWrite,
  ItemDb,
  nextOutboxFlushAt,
  outboxDueAt,
} from '@liveworkspace/index-app';
import { SITE_TRASHED_CLOSE } from '@livesites/api-schema';
import { disarmRoomAlarm } from '@liveworkspace/api-kit/room-alarm';
import { CHANGESET_RETENTION_MS } from '@livesites/api-schema';
import { dropOldSourcePeople } from '../connected/source-people';
import { deleteOldChangesets } from '../db/changesets';
import { forgetSiteMediaRefs } from '../media';
import { siteShares } from './tab-shares';
import { siteRoom } from '../site-client';
import { hasSiteSchema, migrateSiteSchema } from './site-schema';
import { readSiteMeta } from './site-content';
import {
  checkCommunityPost,
  COMMUNITY_CHECK_MS,
  communityCheckDueAt,
  leaveCommunity,
  readCommunityPost,
  type CommunityPost,
} from './community-post';
import { drainOutbox } from './site-outbox';
import { forgetRoomAutomations, restoreRoomAutomations } from '@liveworkspace/automations/room';
import type { SiteRoom } from './site-room';
import type { SiteEnv } from '../types';
import { closeSockets } from '@liveworkspace/index-app/room/sessions/sockets';

// The site's own daily upkeep: old changesets and old visit totals go.
export const MAINTENANCE_EVERY_MS = 24 * 60 * 60 * 1000;

export const MAINTENANCE_KEY = 'maintenance-at';

// After a wake: the site id and anything the outbox still owes the index and the media service. Reads only; a site with no schema yet
// (an id nothing has written) stays without one.
export function restoreContentState(room: SiteRoom, maintenanceAt: number | undefined): void {
  room.maintenanceAt = maintenanceAt ?? null;
  const sql = room.state.storage.sql;
  if (!sql || !hasSiteSchema((q) => sql.exec(q))) return;
  ensureSchema(room);
  const row = sql.exec('SELECT id FROM site LIMIT 1').toArray()[0];
  if (typeof row?.id === 'string' && room.siteId === null) room.siteId = row.id;
  // Anything owed goes now, or when its wait after a failure is over (index-app outbox.ts).
  const due = outboxDueAt(sql);
  if (due !== null) room.flushAt = Math.max(Date.now(), due);
  room.shares.restore();
  // The Community post's next check (community-post.ts), from when it last asked.
  const post = sql
    .exec<{ checked_at: number }>('SELECT checked_at FROM community_post LIMIT 1')
    .toArray()[0];
  room.communityAt = post ? post.checked_at + COMMUNITY_CHECK_MS : null;
  // The site's rules: what they hear, and what waits to run (automations/site-automations.ts).
  restoreRoomAutomations(room, Date.now());
}

// The schema on first use (site-schema.ts), and the site's row once its id is known, so the content's
// foreign keys always find it. A row made here has no dates (0): a create or a copy sets them, and the
// summary push never moves saved_at back.
export function ensureSchema(room: SiteRoom): void {
  if (room.schemaReady && (room.siteRowReady || room.siteId === null)) return;
  const sql = room.state.storage.sql;
  if (!room.schemaReady) {
    migrateSiteSchema((q) => sql.exec(q));
    room.schemaReady = true;
  }
  if (room.siteId !== null && !room.siteRowReady) {
    sql.exec('INSERT OR IGNORE INTO site (id, saved_at, created_at) VALUES (?, 0, 0)', room.siteId);
    room.siteRowReady = true;
  }
}

// The env a drain runs with: the room's, over a database whose writes note nothing, as the drain's own bookkeeping (the
// outbox delete, a share's sent mark) is no edit. A handle of its own rather than a flag held across the drain's awaits,
// so a request that writes while a push is out is still noted: counted as its person's edit, and pushed next.
function drainEnvOf(room: SiteRoom): SiteEnv | undefined {
  const env = room.roomEnv;
  if (!env) return undefined;
  const { storage } = room.state;
  const db = new ItemDb(storage.sql, {
    transaction: (fn) => storage.transactionSync(fn),
    ensureSchema: () => ensureSchema(room),
    onWrite: () => {},
  });
  return { ...env, SITE_DB: db.asD1() };
}

// The daily upkeep is set from a site's first write or count, and sets itself again each day (maintain).
export function planUpkeep(room: SiteRoom): void {
  if (room.maintenanceAt !== null) return;
  room.maintenanceAt = Date.now() + MAINTENANCE_EVERY_MS;
  void room.state.storage.put(MAINTENANCE_KEY, room.maintenanceAt);
  room.armAlarm();
}

// A content write happened: push to the index and the media service on idle, at most once a minute (site-outbox.ts). Writes the drains
// themselves make go through drainEnvOf and never reach here.
export function noteWrite(room: SiteRoom): void {
  room.writes++;
  planUpkeep(room);
  // A shared tab's holders get their copy on idle (tab-shares.ts).
  if (room.shares.noteWrite()) room.armAlarm();
  // A drain set far off, for a key in backoff, gives way to the key just written.
  const at = flushAfterWrite(room.state.storage.sql, room.flushAt, Date.now(), room.lastFlushAt);
  if (at === null) return;
  room.flushAt = at;
  room.armAlarm();
}

// Push what the outbox holds to the index and the media service now. A failure keeps it and retries later.
// Push what the outbox holds now, and send what the shared tabs' holders are owed. A failure keeps it and retries
// later.
export async function drain(room: SiteRoom): Promise<void> {
  await drainIndex(room);
  await drainShares(room);
}

// Send the other holders of its shared tabs what they are owed (tab-shares.ts). A failure keeps it for later.
export async function drainShares(room: SiteRoom): Promise<void> {
  const env = drainEnvOf(room);
  const siteId = room.siteId;
  if (!env || !siteId || !room.schemaReady) {
    room.shares.clear();
    return;
  }
  const done = await room.shares.send(() =>
    siteShares.drain(env, siteId, (to, messages) =>
      siteRoom(env, to).receiveShares(siteId, messages),
    ),
  );
  if (done && done.sent > 0) console.debug('[tab-shares] sent', { siteId, sent: done.sent });
}

export async function drainIndex(room: SiteRoom): Promise<void> {
  const env = drainEnvOf(room);
  const siteId = room.siteId;
  room.flushAt = null;
  if (!env || !siteId || !room.schemaReady) return;
  try {
    const { keys, pushes, more } = await drainOutbox(env, siteId);
    room.lastFlushAt = Date.now();
    if (keys > 0) console.debug('[design-outbox] pushed', { siteId, keys, pushes });
    // A big import's tabs go a batch at a time, back to back, not a minute apart.
    if (more) room.flushAt = Date.now() + FLUSH_IDLE_MS;
  } catch (error) {
    // The drain itself failed (a read, say): a push that fails is counted on its keys instead.
    console.warn('[design-outbox] push failed', { siteId, error: String(error) });
    room.flushAt = Date.now() + FLUSH_RETRY_MS;
  }
  // Anything written while the push was in flight goes next time; a key that failed, when its wait is over.
  if (room.flushAt === null)
    room.flushAt = nextOutboxFlushAt(room.state.storage.sql, Date.now(), room.lastFlushAt);
}

// The site's daily upkeep, once a day per site with content: changesets past their retention go (CS28), and visit
// totals past theirs (docs/specs/040-publishing/site-dashboard.md "What is kept"), visited or not.
export async function maintain(room: SiteRoom, now: number): Promise<void> {
  const env = room.roomEnv;
  const siteId = room.siteId;
  room.maintenanceAt = now + MAINTENANCE_EVERY_MS;
  await room.state.storage.put(MAINTENANCE_KEY, room.maintenanceAt);
  await keepLedger(room, now);
  if (!env || !siteId || !room.schemaReady) return;
  try {
    room.visits.dropOld();
  } catch (error) {
    console.warn('[visits] upkeep failed', { siteId, error: String(error) });
  }
  try {
    const gone = await deleteOldChangesets(env, now - CHANGESET_RETENTION_MS);
    await dropOldSourcePeople(env.SITE_DB, now);
    if (gone > 0) console.info('[changeset] retention', { siteId, deleted: gone });
  } catch (error) {
    console.warn('[site-room] upkeep failed', { siteId, error: String(error) });
  }
}

// The ledger's share of the upkeep: an entry nobody has touched for 30 days goes (room-ledger-store.ts). It never
// stops the rest of the upkeep.
async function keepLedger(room: SiteRoom, now: number): Promise<void> {
  try {
    const kept = await room.ledger.upkeep({ now, seq: room.seq, tabs: storedTabIds(room) });
    if (kept.dropped > 0 || kept.stamped > 0) console.info('[ledger] upkeep', kept);
  } catch (error) {
    console.warn('[ledger] upkeep failed', { error: String(error) });
  }
}

// The ids of the tabs this room stores, or null when it can't say (no schema yet, or no tabs).
function storedTabIds(room: SiteRoom): ReadonlySet<string> | null {
  const sql = room.state.storage.sql;
  if (!sql || !(room.schemaReady || hasSiteSchema((q) => sql.exec(q)))) return null;
  const ids = new Set(
    sql
      .exec<{ id: string }>('SELECT id FROM tabs')
      .toArray()
      .map((r) => r.id),
  );
  return ids.size > 0 ? ids : null;
}

// A site going for good tells the other holders of its shared tabs it left, so their copies stop counting it.
// Best effort: a holder that misses this hears `gone` the next time it sends here, and drops it then.
async function leaveShares(room: SiteRoom): Promise<void> {
  const env = room.roomEnv;
  const siteId = room.siteId;
  const sql = room.state.storage.sql;
  if (!env || !siteId || !sql || !hasSiteSchema((q) => sql.exec(q))) return;
  ensureSchema(room);
  await siteShares.leaveAll(env, siteId, (to, messages) =>
    siteRoom(env, to).receiveShares(siteId, messages),
  );
}

// Ask the index where the Community post's design stands, and send the service what changed (community-post.ts).
// A failure keeps the post and tries again at the next check.
export async function checkCommunity(room: SiteRoom, now: number): Promise<void> {
  const siteId = room.siteId;
  room.communityAt = null;
  if (siteId === null || !room.storedSchema()) return;
  const env = room.requireEnv();
  let post: CommunityPost | null;
  try {
    post = await checkCommunityPost(env, siteId, await readSiteMeta(env, siteId), now);
  } catch (error) {
    console.warn('[community] check failed', { error: String(error) });
    post = await readCommunityPost(env);
    if (post) {
      room.communityAt = now + COMMUNITY_CHECK_MS;
      return;
    }
  }
  room.communityAt = communityCheckDueAt(post);
}

// The site is gone for good: end every session, then drop everything stored here, which includes the
// collaboration ledger's comment, idea and answer text, the order state and the alarm.
// The ledger's queued writes land first, so none of them can re-create a key after the wipe.
// That includes the site's content: its SQLite goes with everything else.
export async function purge(room: SiteRoom, siteId?: string): Promise<void> {
  if (siteId !== undefined) room.bindSite(siteId);
  closeSockets(room, () => [SITE_TRASHED_CLOSE, 'site-purged']);
  room.opLog = [];
  await leaveShares(room);
  // A site going for good takes its Community post with it: the service hears it is gone.
  if (room.siteId !== null && room.storedSchema())
    await leaveCommunity(room.requireEnv(), room.siteId);
  await room.ledger.settled();
  // What the site holds outside its own storage: its images' references at the media service.
  const env = room.roomEnv;
  const id = room.siteId;
  await disarmRoomAlarm(room.state.storage);
  await room.state.storage.deleteAll();
  if (env && id) {
    await forgetSiteMediaRefs(env, id);
  }
  room.schemaReady = false;
  room.siteRowReady = false;
  room.flushAt = null;
  room.shares.clear();
  room.maintenanceAt = null;
  room.communityAt = null;
  // Its rules went with its SQLite: nothing is heard and nothing of theirs wakes it.
  forgetRoomAutomations(room);
  room.sources.forget();
  room.timed.forget();
  room.enquiries.forget();
  console.info('[room] purged');
}
