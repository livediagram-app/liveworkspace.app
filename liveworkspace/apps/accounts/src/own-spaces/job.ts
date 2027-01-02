// Converting the accounts from before (liveworkspace/docs/specs/003-accounts/own-space.md "Converting the ones from
// before"; the owner's steps are own-space-runbook.md). The cron runs it, for the accounts own_space_job names and only
// while the `job` switch is on. One account at a time, guests a few at a time, each step safe to repeat, its place kept in
// its row, so a run that stops anywhere is carried on by the next. Any count that doesn't match puts that account back and
// turns the job off.
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { BUMP, REV } from '../teams/shared.ts';
import { MAX_TRIES } from './job-row.ts';
import {
  guestSpaceStatements,
  ownSpaceStatements,
  readOwnSpace,
  renameAgainStatements,
  switchedOn,
  TOKENS_RUN_OUT_MS,
} from '../teams/own-space.ts';
import { convertEverywhere, type OwnSpaceAnswer, type OwnSpaceCall } from './services.ts';

/** How long one run goes on, and how long its lease outlasts it: a run that died frees the job for the next. */
export const RUN_MS = 4 * 60_000;
const LEASE_MS = 10 * 60_000;
// Spaces made in one run: they only wait after it, so more at once saves waiting.
const MAKE_PER_RUN = 500;
/** Guests converted side by side: nearly all their time is waiting for an answer. Each waits for one thing at a time, and
 *  a Worker may wait for six at once, so one is left over. */
export const GUESTS_AT_ONCE = 5;
/** Guests in one run. Each costs about 11 requests, and with the spaces made and the services told a run stays well under
 *  the 10,000 a Worker may make. */
export const GUESTS_PER_RUN = 600;

type JobRow = {
  person_id: string;
  action: 'convert' | 'dry_run' | 'put_back';
  state: string;
  made_at: number | null;
  before: string | null;
  ms: number;
  tries: number;
};

/** What is compared, by service. `members` is accounts' own: who is in the space. */
export type Counts = {
  index: Record<string, number>;
  media: Record<string, number>;
  subscription: Record<string, unknown>;
  members: string[];
};

export type JobRun = {
  ran: boolean;
  made: number;
  done: number;
  putBack: number;
  counted: number;
  failed: number;
  stopped: boolean;
};

/** One run. Never throws for one account's sake. */
export async function runOwnSpaceJob(
  db: D1Database,
  call: OwnSpaceCall,
  clock: () => number = Date.now,
): Promise<JobRun> {
  const run: JobRun = {
    ran: false,
    made: 0,
    done: 0,
    putBack: 0,
    counted: 0,
    failed: 0,
    stopped: false,
  };
  const began = clock();
  const held = await db
    .prepare(
      `UPDATE own_space_switch SET lease_until = ?1
       WHERE name = 'job' AND is_on = 1 AND (lease_until IS NULL OR lease_until <= ?2)`,
    )
    .bind(began + LEASE_MS, began)
    .run();
  if (!held.meta.changes) return run;
  run.ran = true;
  let guests = 0;
  try {
    run.made = await makeSpaces(db, began);
    while (guests < GUESTS_PER_RUN) {
      const now = clock();
      if (now - began >= RUN_MS) break;
      // Asked before every account, or few guests, so turning the job off stops it within those.
      if ((await switchedOn(db, 'job')) === null) {
        run.stopped = true;
        break;
      }
      const rows = await nextRows(db, now);
      if (rows.length === 0) break;
      if (isGuestToConvert(rows[0]!)) guests += rows.length;
      // All of them finish, whatever happens to one: none is left half way for a fault that isn't its own.
      const settled = await Promise.allSettled(
        rows.map(async (row) => {
          const outcome = await one(db, call, row, clock);
          if (outcome === 'mismatch') await turnOff(db, clock());
          return outcome;
        }),
      );
      for (const result of settled) {
        if (result.status === 'rejected') continue;
        if (result.value === 'mismatch') {
          run.failed++;
          run.stopped = true;
        } else run[result.value]++;
      }
      const broken = settled.find((result) => result.status === 'rejected');
      if (broken) throw broken.reason;
      if (run.stopped) break;
    }
  } finally {
    await db.prepare(`UPDATE own_space_switch SET lease_until = NULL WHERE name = 'job'`).run();
  }
  return run;
}

const turnOff = (db: D1Database, now: number) =>
  db
    .prepare(`UPDATE own_space_switch SET is_on = 0, changed_at = ? WHERE name = 'job'`)
    .bind(now)
    .run();

/** Step 1, for every account asked for: its space, itself its admin, and its pointer. Its tokens name the space from
 *  here on, and nothing of its work has moved. */
async function makeSpaces(db: D1Database, now: number): Promise<number> {
  const { results } = await db
    .prepare(
      `SELECT person_id FROM own_space_job WHERE action = 'convert' AND state = 'queued' ORDER BY queued_at, person_id
       LIMIT ?`,
    )
    .bind(MAKE_PER_RUN)
    .all<{ person_id: string }>();
  let made = 0;
  for (const { person_id: id } of results) {
    const guest = id.startsWith('guest_');
    const waiting = db
      .prepare(
        `UPDATE own_space_job SET state = 'waiting', made_at = COALESCE(made_at, ?2), before = NULL, after = NULL, ms = 0
         WHERE person_id = ?1 AND state = 'queued' AND EXISTS (SELECT 1 FROM own_space WHERE person_id = ?1)`,
      )
      .bind(id, now);
    const oldName = db
      .prepare(
        `UPDATE own_space_job SET old_name = (SELECT name FROM team WHERE id = ?2 AND madeForPerson = 0)
         WHERE person_id = ?1 AND old_name IS NULL`,
      )
      .bind(id, myWorkId(id));
    const written = await db.batch([
      oldName,
      ...(guest
        ? guestSpaceStatements(db, id, now)
        : [
            ...ownSpaceStatements(db, id, myWorkId(id), { now, readyAt: null, renamed: true }),
            // Put back once and asked for again: its new name with it.
            ...renameAgainStatements(db, id, now),
          ]),
      waiting,
    ]);
    if (written.at(-1)!.meta.changes) made++;
    // No such account: closed since it was asked for.
    else await finish(db, id, 'failed', now, { error: 'no_account' });
  }
  return made;
}

const isGuestToConvert = (row: JobRow): boolean =>
  row.action === 'convert' && row.person_id.startsWith('guest_');

/** What to work on next: one part way first, then one whose wait is over, a count or a put back asked for. A guest's token
 *  is that guest whatever it says, so a guest never waits. One account, or the guests to convert that come next. */
async function nextRows(db: D1Database, now: number): Promise<JobRow[]> {
  const { results } = await db
    .prepare(
      `SELECT person_id, action, state, made_at, before, ms, tries FROM own_space_job
       WHERE tries < ?2 AND (state = 'converting' OR (state = 'waiting' AND (made_at <= ?1 OR substr(person_id, 1, 6) = 'guest_'))
         OR (state = 'queued' AND action <> 'convert'))
       ORDER BY tries, state, queued_at, person_id LIMIT ?3`,
    )
    .bind(now - TOKENS_RUN_OUT_MS, MAX_TRIES, GUESTS_AT_ONCE)
    .all<JobRow>();
  const others = results.findIndex((row) => !isGuestToConvert(row));
  return others < 0 ? results : results.slice(0, Math.max(others, 1));
}

type Outcome = 'done' | 'putBack' | 'counted' | 'failed' | 'mismatch';

async function one(
  db: D1Database,
  call: OwnSpaceCall,
  row: JobRow,
  clock: () => number,
): Promise<Outcome> {
  const id = row.person_id;
  const from = clock();
  const spent = () => row.ms + (clock() - from);
  try {
    if (row.action === 'dry_run') {
      const before = await countAll(db, call, id);
      await finish(db, id, 'counted', clock(), { before, ms: spent() });
      return 'counted';
    }
    if (row.action === 'put_back') {
      await putBack(db, call, id, clock(), spent);
      return 'putBack';
    }
    // The counts from before anything moved are kept the first time, and a repeat compares with those.
    const before = row.before ? (JSON.parse(row.before) as Counts) : await countAll(db, call, id);
    await db
      .prepare(
        `UPDATE own_space_job SET state = 'converting', before = COALESCE(before, ?2) WHERE person_id = ?1`,
      )
      .bind(id, JSON.stringify(before))
      .run();
    const own = (await readOwnSpace(db, id))!;
    const who = { personId: id, ownSpaceId: own.space_id };
    if (!(await convertEverywhere(call, who))) throw new Error('service_unavailable');
    const after = await countAll(db, call, id);
    const wrong = differences(before, after);
    if (wrong.length > 0) {
      console.error('[own-space] counts differ: put back, and the job is off', {
        person: id,
        wrong,
      });
      await putBack(db, call, id, clock(), spent, {
        after,
        error: `mismatch: ${wrong.join(', ')}`,
      });
      return 'mismatch';
    }
    await db.batch([
      db
        .prepare(
          `UPDATE own_space SET ready_at = COALESCE(ready_at, ?2), told_at = ?2 WHERE person_id = ?1 AND space_id = ?3`,
        )
        .bind(id, clock(), own.space_id),
      finishStatement(db, id, 'done', clock(), { after, ms: spent() }),
    ]);
    return 'done';
  } catch (error) {
    const failed = row.tries + 1 >= MAX_TRIES;
    const log = failed ? console.error : console.warn;
    log('[own-space] an account stopped; it goes on from here', {
      person: id,
      tries: row.tries + 1,
      error: String(error),
    });
    await db
      .prepare(
        'UPDATE own_space_job SET tries = tries + 1, error = ?2, ms = ?3 WHERE person_id = ?1',
      )
      .bind(id, String(error).slice(0, 300), spent())
      .run();
    return 'failed';
  }
}

/** A service's answer, or this account waits for the next try. */
async function take(answer: Promise<OwnSpaceAnswer | null>): Promise<OwnSpaceAnswer> {
  const got = await answer;
  if (!got) throw new Error('service_unavailable');
  return got;
}

async function countAll(db: D1Database, call: OwnSpaceCall, id: string): Promise<Counts> {
  const who = { personId: id, ownSpaceId: (await readOwnSpace(db, id))?.space_id ?? myWorkId(id) };
  const guest = id.startsWith('guest_');
  const index = await take(call('index', 'count', who));
  const media = guest ? {} : await take(call('media', 'count', who));
  const subscription = guest ? {} : await take(call('subscription', 'count', who));
  const { results } = await db
    .prepare(
      `SELECT userId FROM team_member WHERE teamId = ? AND status = 'joined' AND userId IS NOT NULL ORDER BY userId`,
    )
    .bind(myWorkId(id))
    .all<{ userId: string }>();
  return {
    index: (index.counts ?? {}) as Record<string, number>,
    media: (media.counts ?? {}) as Record<string, number>,
    subscription: subscription.counts ?? {},
    members: results.map((r) => r.userId),
  };
}

/**
 * What doesn't match. Someone may be using their account as it converts, so more of anything is theirs; less of anything
 * is not, nor is a row left in the old form (`old`), nor anybody new in the space.
 */
export function differences(before: Counts, after: Counts): string[] {
  const wrong: string[] = [];
  for (const service of ['index', 'media'] as const)
    for (const [name, n] of Object.entries(before[service])) {
      // `alone` is counted in `archived` too, which those files join as the space converts.
      if (typeof n !== 'number' || name === 'old' || name === 'alone') continue;
      const now = after[service][name];
      if (typeof now !== 'number' || now < n) wrong.push(`${service}.${name} ${n} to ${now}`);
    }
  if ((after.index['old'] ?? 0) > 0) wrong.push(`index.old ${after.index['old']}`);
  // Its plan, as the service itself names it: one that had Pro has it.
  const plan = (counts: Counts) => JSON.stringify(counts.subscription['plan'] ?? null);
  if (plan(before) !== plan(after))
    wrong.push(`subscription.plan ${plan(before)} to ${plan(after)}`);
  // Who is in it: nobody the conversion let in.
  const were = new Set(before.members);
  const added = after.members.filter((id) => !were.has(id));
  if (added.length > 0) wrong.push(`members ${added.length} new`);
  return wrong;
}

/** Puts an account back, everywhere. What is new since stays, and so does the space while anything is in it or anyone else
 *  is: its rows go on being read in both forms, and its token goes on naming it. */
async function putBack(
  db: D1Database,
  call: OwnSpaceCall,
  id: string,
  now: number,
  spent: () => number,
  extra: { after?: Counts; error?: string } = {},
): Promise<void> {
  const own = await readOwnSpace(db, id);
  // Out of the space made for them, or no longer running it, what they had before would give it back to them alone.
  const runs = await db
    .prepare(
      `SELECT 1 AS y FROM team_member WHERE teamId = ? AND userId = ? AND status = 'joined' AND role = 'admin'`,
    )
    .bind(myWorkId(id), id)
    .first();
  if (own && !id.startsWith('guest_') && (own.space_id !== myWorkId(id) || !runs)) {
    await finish(db, id, 'failed', now, { ...extra, ms: spent(), error: 'not_theirs_to_put_back' });
    return;
  }
  const who = { personId: id, ownSpaceId: own?.space_id ?? myWorkId(id) };
  const guest = id.startsWith('guest_');
  let left = 0;
  // From here on no service is known to have it converted, whatever this reaches (settle.ts reads it so).
  const held = await db
    .prepare('UPDATE own_space SET told_at = NULL WHERE person_id = ? AND space_id = ?')
    .bind(id, myWorkId(id))
    .run();
  // They left or deleted it since it was read: it is no longer theirs to have back.
  if (own && !held.meta.changes) {
    await finish(db, id, 'failed', now, { ...extra, ms: spent(), error: 'not_theirs_to_put_back' });
    return;
  }
  // The other way round from converting, so nothing is ever ahead of the plan and the pictures it needs.
  if (!guest) await take(call('subscription', 'put_back', who));
  left += (await take(call('index', 'put_back', who))).left ?? 0;
  if (!guest) left += (await take(call('media', 'put_back', who))).left ?? 0;
  const after = extra.after ?? (await countAll(db, call, id));
  await db.batch([
    db.prepare(BUMP),
    // The name it was given goes back to what it was; a space an admin has changed since it was given it (`renamed_at`:
    // each time it converts) keeps its own.
    db
      .prepare(
        `UPDATE team SET name = COALESCE((SELECT old_name FROM own_space_job WHERE person_id = ?1), name), updatedAt = ?2,
           rev = ${REV} WHERE id = ?3 AND updatedAt <= (SELECT COALESCE(o.renamed_at, o.made_at) FROM own_space o
             WHERE o.person_id = ?1)`,
      )
      .bind(id, now, myWorkId(id)),
    // The space, its member and its pointer stay: tokens that name it are out there, and both forms are read by it.
    db
      .prepare(
        'UPDATE own_space SET ready_at = NULL, told_at = NULL, renamed_at = NULL WHERE person_id = ?',
      )
      .bind(id),
    finishStatement(db, id, extra.error ? 'failed' : 'put_back', now, {
      after,
      ms: spent(),
      error: extra.error ?? (left > 0 ? `left ${left}` : null),
    }),
  ]);
}

type Finish = { before?: Counts; after?: Counts; ms?: number; error?: string | null };

function finishStatement(
  db: D1Database,
  id: string,
  state: string,
  now: number,
  { before, after, ms, error }: Finish,
): D1PreparedStatement {
  return db
    .prepare(
      `UPDATE own_space_job SET state = ?2, finished_at = ?3, before = COALESCE(?4, before), after = COALESCE(?5, after),
         ms = COALESCE(?6, ms), error = ?7 WHERE person_id = ?1`,
    )
    .bind(
      id,
      state,
      now,
      before ? JSON.stringify(before) : null,
      after ? JSON.stringify(after) : null,
      ms ?? null,
      error ?? null,
    );
}

const finish = async (db: D1Database, id: string, state: string, now: number, what: Finish) => {
  await finishStatement(db, id, state, now, what).run();
};
