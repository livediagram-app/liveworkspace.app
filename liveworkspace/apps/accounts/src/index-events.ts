// Teams' events for the team audit log (liveworkspace/docs/specs/003-accounts/accounts.md "Team events for the audit
// log"). The index keeps the log beside its event log for every app; teams are this Worker's, so it tells the index
// what happened to them: an invitation sent, joined or declined, a role changed, a member removed or leaving, a team
// renamed.
//
// Each event is written to the outbox (`index_events_outbox`) in the batch that makes its change (`eventStatement`),
// so no change is ever recorded without its event. After the response, the request's events go to the index in one
// call (`POST ${INDEX_URL}/internal/events`, the merge key, at most EVENTS_BATCH a call); the frequent cron resends
// whatever is still waiting. An event's id is its own and stable, so
// sending one twice changes nothing at the index. An event carries its actor's name and, for a member, their name or
// address, so the audit log can say who without asking here.
import type { Env } from './env.ts';
import { indexPurgeConfig, type IndexPurgeConfig } from './index-purge.ts';

// The index's limit (@liveworkspace/index-client APP_EVENTS_MAX).
export const EVENTS_BATCH = 100;
// Calls the cron makes per run, at most.
export const EVENTS_CALLS_PER_RUN = 10;
// An event the index keeps refusing (a malformed one: a 4xx) is dropped after this many tries. A try the index did
// not answer counts for none.
export const EVENTS_MAX_ATTEMPTS = 96;
// The most events kept waiting: with no index to send to (INDEX_URL or its key unset), or one that is down for
// days, the oldest beyond this go, so the outbox never grows without bound. A day's worth many times over.
export const EVENTS_OUTBOX_MAX = 5_000;
const EVENTS_TIMEOUT_MS = 5_000;

export type TeamEventType =
  | 'team_invite_sent'
  | 'team_joined'
  | 'team_declined'
  | 'team_role_changed'
  | 'team_member_removed'
  | 'team_renamed'
  | 'team_ai_key_changed'
  // An admin turned AI off or back on in the team's work (ai-keys.md "No AI for a team or an organisation").
  | 'team_ai_off_changed'
  // An admin set, replaced or removed the team's square logo (accounts.md "The team's logo").
  | 'team_logo_changed'
  // Someone shared their My Work, having accepted that whoever they add sees everything in it (teams/my-work.ts).
  | 'my_work_shared'
  // An organisation's change (organisations.md "The audit log"), logged under the organisation's id.
  | 'organisation_changed';

export type TeamEvent = {
  id: string;
  type: TeamEventType;
  actorId: string | null;
  actorName?: string | null;
  // The team's name.
  title: string;
  // `teamId` names the team whose audit log it goes in.
  detail: Record<string, string | null> & { teamId: string };
  at: number;
};

// Set once a request wrote an event, so a request that wrote none sends nothing.
let written = false;

/**
 * The statement that queues one event, for the batch that makes its change. `guard` is SQL that must hold for
 * the event to be queued (a token minted only under the limit): it runs after the change in the same batch.
 */
export function eventStatement(
  db: D1Database,
  event: TeamEvent,
  guard?: { sql: string; args: unknown[] },
): D1PreparedStatement {
  written = true;
  const body = JSON.stringify(event);
  return db
    .prepare(
      `INSERT OR IGNORE INTO index_events_outbox (id, body, createdAt) SELECT ?, ?, ?${
        guard ? ` WHERE ${guard.sql}` : ''
      }`,
    )
    .bind(event.id, body, event.at, ...(guard?.args ?? []));
}

type OutboxRow = { id: string; body: string };

async function post(config: IndexPurgeConfig, events: unknown[]): Promise<number> {
  const send = config.indexService ? config.indexService.fetch.bind(config.indexService) : fetch;
  try {
    const response = await send(`${config.indexUrl}/internal/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${config.indexKey}` },
      body: JSON.stringify({ events }),
      signal: AbortSignal.timeout(EVENTS_TIMEOUT_MS),
    });
    await response.body?.cancel();
    return response.status;
  } catch {
    return 0;
  }
}

type Sent = { taken: string[]; refused: string[]; away: boolean };

// What the index answers for a call it read and would not take. Anything else (it is down, busy, or its key is being
// changed) says nothing about the events, so it is never counted against them.
const REFUSED: ReadonlySet<number> = new Set([400, 413, 422]);

/** Sends `rows` in one call; a call the index refuses is halved until the event at fault is alone, so one it will
 *  never take holds back none of the others, in a call for each halving. */
async function sendRows(config: IndexPurgeConfig, rows: OutboxRow[]): Promise<Sent> {
  const status = await post(
    config,
    rows.map((r) => JSON.parse(r.body) as unknown),
  );
  const ids = rows.map((r) => r.id);
  if (status >= 200 && status < 300) return { taken: ids, refused: [], away: false };
  if (!REFUSED.has(status)) {
    console.warn('[events] events not taken; the cron sends them again', { status });
    return { taken: [], refused: [], away: true };
  }
  if (rows.length === 1) {
    console.warn('[events] an event refused', { status, id: ids[0] });
    return { taken: [], refused: ids, away: false };
  }
  const half = Math.ceil(rows.length / 2);
  const first = await sendRows(config, rows.slice(0, half));
  if (first.away) return first;
  const rest = await sendRows(config, rows.slice(half));
  return {
    taken: [...first.taken, ...rest.taken],
    refused: [...first.refused, ...rest.refused],
    away: rest.away,
  };
}

/**
 * Sends what is waiting, oldest first, up to `calls` batches of EVENTS_BATCH. What the index took is cleared; an event
 * it refused is tried again by a later run and dropped after EVENTS_MAX_ATTEMPTS. `fresh`: only events never refused,
 * for the send after a request, so a refused one costs each request nothing. Never throws.
 */
export async function flushEvents(
  db: D1Database,
  config: IndexPurgeConfig,
  calls = 1,
  { fresh = false }: { fresh?: boolean } = {},
): Promise<{ sent: number; waiting: boolean }> {
  if (!config.indexUrl || !config.indexKey) return { sent: 0, waiting: false };
  let sent = 0;
  const refused: string[] = [];
  try {
    for (let i = 0; i < calls; i++) {
      const { results } = await db
        .prepare(
          `SELECT id, body FROM index_events_outbox
           WHERE id NOT IN (SELECT value FROM json_each(?)) ${fresh ? 'AND attempts = 0' : ''}
           ORDER BY createdAt, id LIMIT ?`,
        )
        .bind(JSON.stringify(refused), EVENTS_BATCH)
        .all<OutboxRow>();
      if (results.length === 0) return { sent, waiting: refused.length > 0 };
      const answer = await sendRows(config, results);
      refused.push(...answer.refused);
      const statements = [
        ...(answer.taken.length > 0
          ? [
              db
                .prepare(
                  'DELETE FROM index_events_outbox WHERE id IN (SELECT value FROM json_each(?))',
                )
                .bind(JSON.stringify(answer.taken)),
            ]
          : []),
        ...(answer.refused.length > 0
          ? [
              db
                .prepare(
                  `UPDATE index_events_outbox SET attempts = attempts + 1
                   WHERE id IN (SELECT value FROM json_each(?))`,
                )
                .bind(JSON.stringify(answer.refused)),
              db
                .prepare('DELETE FROM index_events_outbox WHERE attempts >= ?')
                .bind(EVENTS_MAX_ATTEMPTS),
            ]
          : []),
      ];
      if (statements.length > 0) await db.batch(statements);
      sent += answer.taken.length;
      if (answer.away) return { sent, waiting: true };
      if (results.length < EVENTS_BATCH) return { sent, waiting: refused.length > 0 };
    }
    return { sent, waiting: true };
  } catch (error) {
    console.warn('[events] flush failed', error);
    return { sent, waiting: true };
  }
}

/**
 * Drops the oldest waiting events beyond EVENTS_OUTBOX_MAX (the cron's, every run), whether or not an index is
 * configured. Returns how many went. Never throws.
 */
export async function trimEventOutbox(db: D1Database, max = EVENTS_OUTBOX_MAX): Promise<number> {
  try {
    const result = await db
      .prepare(
        `DELETE FROM index_events_outbox WHERE id IN (
           SELECT id FROM index_events_outbox ORDER BY createdAt DESC, id DESC LIMIT -1 OFFSET ?
         )`,
      )
      .bind(max)
      .run();
    return result.meta.changes ?? 0;
  } catch (error) {
    console.warn('[events] trim failed', error);
    return 0;
  }
}

/** After a request that wrote an event: sends it once the response has gone. Nothing written costs nothing. */
export function flushEventsAfter(env: Env, ctx: Pick<ExecutionContext, 'waitUntil'>): void {
  if (!written) return;
  written = false;
  ctx.waitUntil(flushEvents(env.AUTH_DB, indexPurgeConfig(env), 1, { fresh: true }));
}
