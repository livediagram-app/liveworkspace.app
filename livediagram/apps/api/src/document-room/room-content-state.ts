import {
  FLUSH_IDLE_MS,
  FLUSH_RETRY_MS,
  flushAfterWrite,
  ItemDb,
  type ItemHeadSync,
  nextOutboxFlushAt,
  outboxDueAt,
} from '@liveworkspace/index-app';
import { sqlItemHeadSync } from '@liveworkspace/index-app/room/sessions/head';
import { settleRuleCount } from '@liveworkspace/automations/room';
import { CHANGESET_RETENTION_MS } from '@livediagram/api-schema';
import { dropGoneTabSlides } from '@liveworkspace/api-kit/copied-deck';
import { deleteOldChangesets } from '../db/changesets';
import { documentRoom } from '../document-client';
import { COMMUNITY_CHECK_MS as COMMUNITY_CHECK_EVERY_MS } from './community-post';
import { drainOutbox, keepLeftTeamPictures } from './document-outbox';
import { hasDocumentSchema, migrateDocumentSchema } from './document-schema';
import { documentShares } from './tab-shares';
import { restoreRoomAutomations } from '@liveworkspace/automations/room';
import type { DocumentRoom } from './document-room';
import type { DocumentEnv } from '../types';

// The document room's content state (document-room.ts): its schema and row, the outbox's and the shared tabs'
// schedules, and the daily upkeep. Each function takes the room it acts for.

// The document's own daily upkeep: old changesets go. An empty canvas is moved to the Trash by the index's daily
// empty clean-up, from the summary's `hasContent` (docs/specs/013-workspace/empty-document-cleanup.md).
export const MAINTENANCE_EVERY_MS = 24 * 60 * 60 * 1000;
export const MAINTENANCE_KEY = 'maintenance-at';

// The room's `head`: the canvas's owner and team as its own row holds them, read and written as a grant names them
// (api-kit room/sessions/head.ts). The summary push names the owner; a team change can open or close a Community post.
export function roomHeadSync(room: DocumentRoom): ItemHeadSync {
  return sqlItemHeadSync({
    sql: () => room.state.storage.sql,
    table: 'document',
    itemId: () => room.documentId,
    stored: () => room.hasSchema(),
    ensureSchema: () => room.ensureSchema(),
    leaving: (left, next) => keepLeftTeamPictures(room.requireEnv(), room.documentId!, left, next),
    taken: () => {
      room.state.storage.sql.exec(
        "INSERT OR IGNORE INTO outbox (document_id, kind, key) VALUES (?, 'summary', '')",
        room.documentId,
      );
      room.noteWrite();
      if (room.communityAt !== null) room.communityAt = Date.now();
    },
  });
}

// After a wake: the document id, anything the outbox still owes, and its Community post's next check. Reads only;
// a document with no schema yet (an id nothing has written) stays without one.
export function restoreContentState(room: DocumentRoom, maintenanceAt: number | undefined): void {
  room.maintenanceAt = maintenanceAt ?? null;
  const sql = room.state.storage.sql;
  if (!sql || !hasDocumentSchema((q) => sql.exec(q))) return;
  room.ensureSchema();
  const row = sql.exec('SELECT id FROM document LIMIT 1').toArray()[0];
  if (typeof row?.id === 'string' && room.documentId === null) room.documentId = row.id;
  // Anything owed goes now, or when its wait after a failure is over (index-app outbox.ts).
  const due = outboxDueAt(sql);
  if (due !== null) room.flushAt = Math.max(Date.now(), due);
  room.shares.restore();
  const post = sql
    .exec<{ checked_at: number }>('SELECT checked_at FROM community_post LIMIT 1')
    .toArray()[0];
  room.communityAt = post ? post.checked_at + COMMUNITY_CHECK_EVERY_MS : null;
  // The document's rules: what they hear, and what waits to run (automations/document-automations.ts).
  restoreRoomAutomations(room, Date.now());
}

// A tab's stored name, or null when the store holds no such tab (or no document yet). One primary-key read.
export function storedTabName(room: DocumentRoom, tabId: string): string | null {
  const sql = room.state.storage.sql;
  if (!sql || !room.hasSchema()) return null;
  const row = sql.exec<{ name: string }>('SELECT name FROM tabs WHERE id = ?', tabId).toArray()[0];
  return typeof row?.name === 'string' ? row.name : null;
}

// The schema on first use (document-schema.ts), and the document's row once its id is known, so the content's
// foreign keys always find it. A row made here has no dates (0): a create or a copy sets them, and the
// summary push never moves saved_at back.
export function ensureSchema(room: DocumentRoom): void {
  if (room.schemaReady && (room.documentRowReady || room.documentId === null)) return;
  const sql = room.state.storage.sql;
  if (!room.schemaReady) {
    migrateDocumentSchema((q) => sql.exec(q));
    room.schemaReady = true;
  }
  if (room.documentId !== null && !room.documentRowReady) {
    sql.exec(
      'INSERT OR IGNORE INTO document (id, saved_at, created_at) VALUES (?, 0, 0)',
      room.documentId,
    );
    room.documentRowReady = true;
  }
}

// The env a drain runs with: the room's, over a database whose writes note nothing, as the drain's own bookkeeping (the
// outbox delete, a share's sent mark) is no edit. A handle of its own rather than a flag held across the drain's awaits,
// so a request that writes while a push is out is still noted: counted as its person's edit, and pushed next.
function drainEnvOf(room: DocumentRoom): DocumentEnv | undefined {
  const env = room.roomEnv;
  if (!env) return undefined;
  const { storage } = room.state;
  const db = new ItemDb(storage.sql, {
    transaction: (fn) => storage.transactionSync(fn),
    ensureSchema: () => ensureSchema(room),
    onWrite: () => {},
  });
  return { ...env, DOCUMENT_DB: db.asD1() };
}

// A content write happened: push to the index and the media service on idle, at most once a minute
// (document-outbox.ts), and send a shared tab's holders their copy on idle. Writes the drains themselves
// make go through drainEnvOf and never reach here.
export function noteWrite(room: DocumentRoom): void {
  room.writes++;
  if (room.maintenanceAt === null) {
    room.maintenanceAt = Date.now() + MAINTENANCE_EVERY_MS;
    void room.state.storage.put(MAINTENANCE_KEY, room.maintenanceAt);
    room.armAlarm();
  }
  const now = Date.now();
  if (room.shares.noteWrite()) room.armAlarm();
  // A save may have bound a URL the room hasn't checked (docs/specs/009-elements/live-status.md).
  room.serviceStatus.noteWrite();
  // A drain set far off, for a key in backoff, gives way to the key just written.
  const at = flushAfterWrite(room.state.storage.sql, room.flushAt, now, room.lastFlushAt);
  if (at === null) return;
  room.flushAt = at;
  room.armAlarm();
}

export async function drainIndex(room: DocumentRoom): Promise<void> {
  const env = drainEnvOf(room);
  const documentId = room.documentId;
  room.flushAt = null;
  if (!env || !documentId || !room.schemaReady) return;
  try {
    const { keys, pushes, more } = await drainOutbox(env, documentId);
    room.lastFlushAt = Date.now();
    if (keys > 0) console.debug('[document-outbox] pushed', { documentId, keys, pushes });
    // A big import's tabs go a batch at a time, back to back, not a minute apart.
    if (more) room.flushAt = Date.now() + FLUSH_IDLE_MS;
  } catch (error) {
    // The drain itself failed (a read, say): a push that fails is counted on its keys instead.
    console.warn('[document-outbox] push failed', { documentId, error: String(error) });
    room.flushAt = Date.now() + FLUSH_RETRY_MS;
  }
  // Anything written while the push was in flight goes next time; a key that failed, when its wait is over.
  if (room.flushAt === null) room.flushAt = indexFlushAt(room);
}

// Send the other holders of its shared tabs what they are owed (tab-shares.ts). A failure keeps it for later.
export async function drainShares(room: DocumentRoom): Promise<void> {
  const env = drainEnvOf(room);
  const documentId = room.documentId;
  if (!env || !documentId || !room.schemaReady) {
    room.shares.clear();
    return;
  }
  const done = await room.shares.send(() =>
    documentShares.drain(env, documentId, (to, messages) =>
      documentRoom(env, to).receiveShares(documentId, messages),
    ),
  );
  if (done && done.sent > 0) console.debug('[tab-shares] sent', { documentId, sent: done.sent });
  if (room.flushAt === null) room.flushAt = indexFlushAt(room);
}

// When the outbox next drains, or null when it owes nothing (index-app outbox.ts nextOutboxFlushAt).
function indexFlushAt(room: DocumentRoom): number | null {
  return nextOutboxFlushAt(room.state.storage.sql, Date.now(), room.lastFlushAt);
}

// The document's daily upkeep, once a day per document with content: changesets past their retention go (CS28).
export async function maintain(room: DocumentRoom, now: number): Promise<void> {
  const env = room.roomEnv;
  const documentId = room.documentId;
  room.maintenanceAt = now + MAINTENANCE_EVERY_MS;
  await room.state.storage.put(MAINTENANCE_KEY, room.maintenanceAt);
  await keepLedger(room, now);
  if (!env || !documentId || !room.schemaReady) return;
  try {
    const gone = await deleteOldChangesets(env, now - CHANGESET_RETENTION_MS);
    if (gone > 0) console.info('[changeset] retention', { documentId, deleted: gone });
    // A tab deleted before its slides left with it, or whose slides an open editor saved back since: they go while
    // nobody has the document open (docs/specs/012-collaboration/presentation-mode.md "A deleted tab's slides").
    if (
      room.state.getWebSockets().length === 0 &&
      // A diagram kept in GitHub changes by its repository alone.
      !room.keep.get() &&
      (await dropGoneTabSlides(env.DOCUMENT_DB, documentId))
    )
      console.info('[deck] slides of deleted tabs dropped', { documentId });
    // With Pro on, its rules as its owner's count should hold them (019 "Meters": counts heal).
    await settleRuleCount(room.tier, documentId, room.automations.store);
  } catch (error) {
    console.warn('[document-room] upkeep failed', { documentId, error: String(error) });
  }
}

// The ledger's share of the upkeep: an entry nobody has touched for 30 days goes (room-ledger-store.ts). It never
// stops the rest of the upkeep.
async function keepLedger(room: DocumentRoom, now: number): Promise<void> {
  try {
    const kept = await room.ledger.upkeep({ now, seq: room.seq, tabs: storedTabIds(room) });
    if (kept.dropped > 0 || kept.stamped > 0) console.info('[ledger] upkeep', kept);
  } catch (error) {
    console.warn('[ledger] upkeep failed', { error: String(error) });
  }
}

// The ids of the tabs this room stores, or null when it can't say (no schema yet, or no tabs).
function storedTabIds(room: DocumentRoom): ReadonlySet<string> | null {
  const sql = room.state.storage.sql;
  if (!sql || !(room.schemaReady || hasDocumentSchema((q) => sql.exec(q)))) return null;
  const ids = new Set(
    sql
      .exec<{ id: string }>('SELECT id FROM tabs')
      .toArray()
      .map((r) => r.id),
  );
  return ids.size > 0 ? ids : null;
}

// This env's DOCUMENT_ROOM, answering this item's own id with this object (api-kit room/sessions/namespace.ts).
export { localNamespace } from '@liveworkspace/index-app/room/sessions/namespace';
