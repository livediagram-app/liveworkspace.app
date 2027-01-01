// A deleted team's work (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A deleted team"): each item goes
// to whoever made it, or, where their account is closed, to whoever deleted the team, as a move to My Work puts it
// there.
//
// Two ways in, one worker (`returnTeamsWork`). Accounts names a team right after its deletion (`POST
// /internal/teams-deleted`), and the frequent cron looks at every team the index holds anything for (`sweepDeletedTeams`),
// so a call that never came, a team deleted long ago or an item written late with a token from before are all made good.
// Either way accounts is asked first, and only a team it names as deleted is touched: a live team, one it doesn't know,
// or no answer changes nothing.
//
// The move is chunks of CHUNK items, each one batch guarded by the item still being in the team, so an item somebody
// moved meanwhile stays where they put it, and a run cut short is carried on by the next. Every item lands at the top of
// My Work (or in the Trash, if it was there, with its purge date), since the team's folders are no one person's; the
// folders go once the team holds nothing. What was in the team's Archive (blueprints/archive.md) goes the same way and
// stays archived, its new owner's alone: nobody chose to show it to whoever else is in their My Work. An item with nobody to go to (its maker's account closed, and the deleter's
// too or unknown) is left exactly as it is, the team's folders with it, and counted in the log.

import { accountsFetch, deadlineSignal } from '@liveworkspace/auth-client';
import { budgetOf, budgetSpent as spent, type Budget } from './account-purge';
import { NAMES_PER_CALL, TIMEOUT_MS } from './accounts-access';
import { archiveScopeOf, isMergeCaller, teamScope } from './auth';
import { isId } from './codec';
import { personalCourseStatement } from './courses';
import { sendDriveSignals, touchItem, type DriveTouched } from './drive';
import { accountsUrl, type Env } from './env';
import { eventId } from './events';
import { MADE_BY_BACK } from './makers';
import { settleOwnSpace } from './own-spaces';
import { readyOwnSpaces } from './own-spaces-now';
import {
  beginEnd,
  deleteTheirs,
  finishEnd,
  moveTheirs,
  readSpaceEnd,
  type SpaceEnd,
  unfinishedEnds,
} from './space-end';
import { badRequest, json, notFound, readObject, unauthorized } from './http';

type Db = D1Database;

// Items per batch, and folders per statement.
export const CHUNK = 200;
// Teams asked about per call: accounts' own limit (MAX_DELETED_TEAM_IDS).
export const TEAMS_PER_CALL = 100;
// The teams one request may name: a sanity bound, as the account purge's.
const TEAMS_MAX = 200;
// The teams one cron run looks at, from a starting point that moves each run.
export const TEAMS_PER_RUN = 2_000;
// And of the spaces made for people, beside them.
export const OWN_PER_RUN = 400;

// How much one invocation may spend: wall time, and calls to D1 and accounts.
const CALL_BUDGET = { ms: 5_000, calls: 200 };
const CRON_BUDGET = { ms: 20_000, calls: 300 };

/** One run: the teams accounts called deleted, the items moved, the folders removed, the items with nobody to go to,
 *  and whether all of it was looked at (no: accounts couldn't say, or the budget ran out). */
export type TeamsReturned = {
  teams: number;
  items: number;
  folders: number;
  left: number;
  done: boolean;
};

const none = (): TeamsReturned => ({ teams: 0, items: 0, folders: 0, left: 0, done: true });

// --- What accounts says ---

// One of the index's doors at accounts, with the key the two share. Null when it can't say.
async function askAccounts(
  env: Env,
  budget: Budget,
  route: 'teams-deleted' | 'people',
  ids: readonly string[],
): Promise<Record<string, unknown> | null> {
  const key = env.MERGE_KEY?.trim();
  if (!key || spent(budget)) return null;
  budget.calls--;
  try {
    const res = await accountsFetch(env.ACCOUNTS)(
      `${accountsUrl(env)}/api/account/index/${route}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
        signal: deadlineSignal(TIMEOUT_MS),
      },
    );
    if (!res.ok) {
      await res.body?.cancel();
      return null;
    }
    const body: unknown = await res.json();
    return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// A deleted team, with what accounts knows of who deleted it (its deleted-team-work.ts, DeletedTeam).
type DeletedTeam = {
  id: string;
  deletedBy: string | null;
  organisations: string[];
  admin: string | null;
  // What the person whose own space it was chose for the files they made in it (space-end.ts).
  end: SpaceEnd | null;
};

const idOrNull = (value: unknown): string | null => (isId(value) ? value : null);

// Those of `ids` accounts names as deleted, or null when it can't say. An id it wasn't asked about is ignored.
async function deletedAmong(
  env: Env,
  budget: Budget,
  ids: readonly string[],
): Promise<DeletedTeam[] | null> {
  const body = await askAccounts(env, budget, 'teams-deleted', ids);
  if (!Array.isArray(body?.deleted)) return null;
  const asked = new Set(ids);
  return (body.deleted as unknown[]).flatMap((value) => {
    const team = value as Partial<Record<keyof DeletedTeam, unknown>> | null;
    if (!isId(team?.id) || !asked.has(team.id)) return [];
    asked.delete(team.id);
    return [
      {
        id: team.id,
        deletedBy: idOrNull(team.deletedBy),
        organisations: Array.isArray(team.organisations) ? team.organisations.filter(isId) : [],
        admin: idOrNull(team.admin),
        end: readSpaceEnd(team.end),
      },
    ];
  });
}

// Which people still have an account, each asked about once a run. Null when accounts can't say.
type OpenAccounts = (ids: readonly string[]) => Promise<ReadonlySet<string> | null>;

function openAccounts(env: Env, budget: Budget): OpenAccounts {
  const known = new Map<string, boolean>();
  return async (ids) => {
    // Only an account's id can have one: `deleted` stands for a closed account, and a guest is in no team.
    const wanted = [...new Set(ids)].filter((id) => id.startsWith('user_'));
    const ask = wanted.filter((id) => !known.has(id));
    for (let i = 0; i < ask.length; i += NAMES_PER_CALL) {
      const chunk = ask.slice(i, i + NAMES_PER_CALL);
      const body = await askAccounts(env, budget, 'people', chunk);
      if (!Array.isArray(body?.people)) return null;
      const open = new Set((body.people as { id?: unknown }[]).map((p) => p?.id));
      for (const id of chunk) known.set(id, open.has(id));
    }
    return new Set(wanted.filter((id) => known.get(id)));
  };
}

// Who deleted the team: accounts' event of it, waiting there or already in the organisation's audit log here (whose
// actor reads `deleted` once their account closes), else the one admin the team's rows name. Null when nothing says.
async function deleterOf(db: Db, budget: Budget, team: DeletedTeam): Promise<string | null> {
  if (team.deletedBy) return team.deletedBy;
  if (team.organisations.length > 0) {
    budget.calls--;
    const row = await db
      .prepare(
        `SELECT actor_id FROM team_audit_events
          WHERE team_id IN (SELECT value FROM json_each(?)) AND type = 'organisation_changed'
            AND json_extract(detail, '$.change') = 'team_deleted' AND json_extract(detail, '$.targetTeamId') = ?
          LIMIT 1`,
      )
      .bind(JSON.stringify(team.organisations), team.id)
      .first<{ actor_id: string | null }>();
    if (row) return row.actor_id;
  }
  return team.admin;
}

// --- The move ---

// Every item index begins with `scope` and holds either the live items or the Trash's, so a read of a team's names both.
const LIVE = 'scope = ?1 AND trashed_at IS NULL';
const TRASHED = 'scope = ?1 AND trashed_at IS NOT NULL';

// Whose the items of one of the team's scopes (its own, its Archive's) are, with how many each has.
async function ownersOf(
  db: Db,
  budget: Budget,
  scope: string,
): Promise<{ owner_id: string; n: number }[]> {
  budget.calls--;
  const { results } = await db
    .prepare(
      `SELECT owner_id, SUM(n) AS n FROM (
         SELECT owner_id, COUNT(*) AS n FROM items WHERE ${LIVE} GROUP BY owner_id
         UNION ALL SELECT owner_id, COUNT(*) AS n FROM items WHERE ${TRASHED} GROUP BY owner_id)
       GROUP BY owner_id`,
    )
    .bind(scope)
    .all<{ owner_id: string; n: number }>();
  return results;
}

// The person an item goes to, by its owner in `?2` (a JSON object, owner to person), or null for one it doesn't name.
const RECIPIENT = `json_extract(?2, '$."' || owner_id || '"')`;

// Moves the items of one of the team's scopes to the people `to` names, a chunk a batch, as items/item-routes.ts moves
// one to My Work (from its Archive, to what is theirs alone there): a `moved` event with nobody's name on it, a Space made by Call kept, then the row, its courses asked of no
// team. Answers how many moved, and whether
// every one did.
async function moveItems(
  env: Env,
  budget: Budget,
  teamId: string,
  to: Readonly<Record<string, string>>,
  archived: boolean,
): Promise<{ items: number; done: boolean }> {
  const db = env.INDEX_DB;
  const scope = archived ? archiveScopeOf(teamScope(teamId)) : teamScope(teamId);
  // auth.ts `privateArchiveScope`, or their My Work.
  const under = archived ? 'a:' : 'p:';
  const people = JSON.stringify(to);
  const detail = JSON.stringify({ folderName: null, teamId: null, fromTeamId: teamId });
  let items = 0;
  for (;;) {
    if (spent(budget)) return { items, done: false };
    budget.calls -= 2;
    const { results } = await db
      .prepare(
        `SELECT id FROM items WHERE ${LIVE} AND ${RECIPIENT} IS NOT NULL
         UNION ALL SELECT id FROM items WHERE ${TRASHED} AND ${RECIPIENT} IS NOT NULL
         LIMIT ?3`,
      )
      .bind(scope, people, CHUNK)
      .all<{ id: string }>();
    if (results.length === 0) return { items, done: true };
    const at = Date.now();
    const ids = JSON.stringify(results.map((r) => r.id));
    const events = JSON.stringify(results.map((r) => [r.id, eventId(at)]));
    // Each write names only items still in the team: one moved out since the read is no longer this move's.
    const still = `id IN (SELECT value FROM json_each(?3)) AND scope = ?1 AND ${RECIPIENT} IS NOT NULL`;
    const written = await db.batch<{ id: string; owner_id: string; trashed_at: number | null }>([
      db
        .prepare(
          `INSERT INTO events (id, app, item_id, actor_id, actor_name, type, title, detail, occurred_at)
           SELECT json_extract(e.value, '$[1]'), i.app, i.id, NULL, NULL, 'moved', i.title, ?4, ?5
           FROM json_each(?3) e JOIN items i ON i.id = json_extract(e.value, '$[0]')
           WHERE i.scope = ?1 AND ${RECIPIENT} IS NOT NULL`,
        )
        .bind(scope, people, events, detail, at),
      db
        .prepare(
          `UPDATE item_calls SET made = 0
           WHERE made = 1 AND space_id IN (SELECT id FROM items WHERE ${still})`,
        )
        .bind(scope, people, ids),
      // `updated_at` is the last change to what is in it, so a move leaves it, and `trashed_at` and `purge_at` too.
      db
        .prepare(
          `UPDATE items SET team_id = NULL, folder_id = NULL, owner_id = ${RECIPIENT}, made_by = ${MADE_BY_BACK(RECIPIENT)},
             scope = '${under}' || ${RECIPIENT}
           WHERE ${still}
           RETURNING id, owner_id, trashed_at`,
        )
        .bind(scope, people, ids),
      personalCourseStatement(db, ids),
      // Home is the maker's own space, once it is an ordinary one (own-spaces.ts). What was archived stays theirs alone.
      settleOwnSpace(db, 'items', ids),
    ]);
    const moved = written[2]!.results;
    items += moved.length;
    // The Drive mirrors of the team and of each new owner, as after a person's move (drive.ts).
    const touched: DriveTouched = new Map();
    for (const row of moved) {
      const id = row.trashed_at === null ? row.id : undefined;
      touchItem(touched, { owner_id: row.owner_id, team_id: teamId }, id);
      touchItem(touched, { owner_id: row.owner_id, team_id: null }, id);
    }
    await sendDriveSignals(env, touched, at);
  }
}

// The team's folders, once it holds no item, a chunk a statement (what they file in them, a person's placement default,
// goes with them, as when a folder is deleted). Answers how many went, and whether all did.
async function removeFolders(
  db: Db,
  budget: Budget,
  scope: string,
): Promise<{ folders: number; done: boolean }> {
  let folders = 0;
  for (;;) {
    if (spent(budget)) return { folders, done: false };
    budget.calls--;
    // Counted by RETURNING: `changes` would count the rows its foreign keys touch too.
    const { results } = await db
      .prepare(
        `DELETE FROM folders WHERE id IN (SELECT id FROM folders WHERE scope = ?1 LIMIT ?2)
           AND NOT EXISTS (SELECT 1 FROM items WHERE ${LIVE})
           AND NOT EXISTS (SELECT 1 FROM items WHERE ${TRASHED})
         RETURNING id`,
      )
      .bind(scope, CHUNK)
      .all<{ id: string }>();
    folders += results.length;
    if (results.length < CHUNK) return { folders, done: true };
  }
}

// One team accounts names as deleted, into `out`.
async function returnOne(
  env: Env,
  budget: Budget,
  team: DeletedTeam,
  accounts: OpenAccounts,
  out: TeamsReturned,
): Promise<void> {
  const db = env.INDEX_DB;
  const { end } = team;
  // Its person's choice first, whoever else has files in it: these are the ones they agreed to, and no other.
  if (end) await beginEnd(env, team.id, end);
  if (end?.choice === 'delete') {
    const deleted = await deleteTheirs(env, budget, team.id, end);
    out.items += deleted.items;
    out.done &&= deleted.done;
    if (!deleted.done) return;
  }
  const live = await ownersOf(db, budget, teamScope(team.id));
  const archived = await ownersOf(db, budget, archiveScopeOf(teamScope(team.id)));
  const owners = [...live, ...archived];
  let open = await accounts(owners.map((o) => o.owner_id));
  // Who deleted it is asked only when somebody's account is closed.
  let deleter: string | null = null;
  if (open && owners.some((o) => !open!.has(o.owner_id))) {
    deleter = await deleterOf(db, budget, team);
    const theirs = deleter ? await accounts([deleter]) : new Set<string>();
    if (!theirs) open = null;
    else if (deleter && !theirs.has(deleter)) deleter = null;
  }
  if (!open) {
    out.done = false;
    return;
  }
  const to: Record<string, string> = {};
  let left = 0;
  for (const { owner_id: owner, n } of owners) {
    const person = open.has(owner) ? owner : deleter;
    if (person) to[owner] = person;
    else left += n;
  }
  out.left += left;
  // What goes where they said: theirs, and what would come to them for want of its maker.
  const moving = end?.choice === 'move' && end.to !== null ? { ...end, to: end.to } : null;
  const theirs = moving ? Object.keys(to).filter((owner) => to[owner] === moving.personId) : [];
  for (const owner of theirs) delete to[owner];
  if (Object.keys(to).length > 0) {
    // Everyone files are due to has a space of their own for them, and the one kept here is it.
    budget.calls -= 2;
    if (!(await readyOwnSpaces(env, [...new Set(Object.values(to))]))) {
      out.done = false;
      return;
    }
    for (const fromArchive of [false, true]) {
      if ((fromArchive ? archived : live).length === 0) continue;
      const moved = await moveItems(env, budget, team.id, to, fromArchive);
      out.items += moved.items;
      out.done &&= moved.done;
      if (!moved.done) return;
    }
  }
  if (moving) {
    const went = await moveTheirs(env, budget, team.id, moving, [
      ...new Set([moving.personId, ...theirs]),
    ]);
    out.items += went.items;
    out.done &&= went.done;
    if (!went.done) return;
  }
  // Someone's work stays: the folders it is filed in stay with it.
  if (left === 0) {
    const removed = await removeFolders(db, budget, teamScope(team.id));
    out.folders += removed.folders;
    out.done &&= removed.done;
    if (!removed.done) return;
  }
  if (!(await finishEnd(env, team.id, end))) out.done = false;
}

/** Hands back the work of those of `teamIds` that accounts names as deleted, while the budget lasts. */
export async function returnTeamsWork(
  env: Env,
  teamIds: readonly string[],
  budget: Budget,
  out: TeamsReturned = none(),
): Promise<TeamsReturned> {
  const accounts = openAccounts(env, budget);
  for (let i = 0; i < teamIds.length; i += TEAMS_PER_CALL) {
    const deleted = await deletedAmong(env, budget, teamIds.slice(i, i + TEAMS_PER_CALL));
    if (!deleted) {
      out.done = false;
      return out;
    }
    for (const team of deleted) {
      if (spent(budget)) {
        out.done = false;
        return out;
      }
      out.teams++;
      await returnOne(env, budget, team, accounts, out);
    }
  }
  return out;
}

/** `POST /internal/teams-deleted {teamIds}`, with accounts' key: teams it has just deleted. Answers what this call did;
 *  what is left, the cron carries on. */
export async function handleTeamsDeleted(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  if (!(await isMergeCaller(request, env))) return unauthorized();
  const teamIds = (await readObject(request))?.teamIds;
  if (!Array.isArray(teamIds) || teamIds.length > TEAMS_MAX || !teamIds.every(isId)) {
    return badRequest();
  }
  const out = await returnTeamsWork(env, [...new Set(teamIds)], budgetOf(CALL_BUDGET));
  console.info('[index] deleted teams', JSON.stringify(out));
  return json({ done: out.done, items: out.items });
}

// --- The cron ---

// The scope after `x` that anything is held under, by one seek of each index: never a walk of the items themselves.
const next = (x: string) => `MIN(
  IFNULL((SELECT scope FROM items WHERE scope > ${x} AND scope < ?2 AND trashed_at IS NULL ORDER BY scope LIMIT 1), ?2),
  IFNULL((SELECT scope FROM items WHERE scope > ${x} AND scope < ?2 AND trashed_at IS NOT NULL ORDER BY scope LIMIT 1), ?2),
  IFNULL((SELECT scope FROM folders WHERE scope > ${x} AND scope < ?2 ORDER BY scope LIMIT 1), ?2))`;

/** The statement listing the team scopes held between `?1` and `?2` (neither included), at most `?3`. */
export const HELD_SQL = `WITH RECURSIVE held (scope) AS (
    SELECT ${next('?1')}
    UNION ALL SELECT ${next('held.scope')} FROM held WHERE held.scope < ?2 LIMIT ?3)
  SELECT scope FROM held WHERE scope < ?2`;

// Just past every scope of a kind: `;` follows `:`.
const pastEvery = (prefix: string) => `${prefix.slice(0, -1)};`;

// Where a run starts, so one that can't reach every team doesn't always leave the same ones: team ids are random, and
// each quarter hour's fraction of the golden ratio falls in the widest gap the runs before it left.
const startOf = (prefix: string, now: number): string => {
  const tick = Math.floor(now / (15 * 60 * 1000));
  const at = Math.floor(((tick * 0.6180339887498949) % 1) * 0x100000000);
  return `${prefix}${at.toString(16).padStart(8, '0')}`;
};

// Where a run starts among the spaces made for people (`my_user_…`): their ids are letters and digits of either case.
const OWN = 'my_';
const OWN_ACCOUNT = `${OWN}user_`;
const OWN_LETTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const ownStartOf = (prefix: string, now: number): string => {
  let at = (Math.floor(now / (15 * 60 * 1000)) * 0.6180339887498949) % 1;
  let start = `${prefix}${OWN_ACCOUNT}`;
  for (let i = 0; i < 4; i++) {
    at *= OWN_LETTERS.length;
    start += OWN_LETTERS[Math.floor(at)];
    at %= 1;
  }
  return start;
};

/**
 * What one run walks. The teams' own scopes, then their Archives' (a team may hold nothing else), each from the starting
 * point to the end, then from the beginning up to it; one found by its own scope has had its Archive looked at with it.
 * Then the spaces made for people, one each, in what is left: they end only with an account, whose closing names them
 * here itself (account-purge.ts), so this is a second look, and it never keeps a team waiting.
 */
export function sweepRanges(now: number) {
  const prefixes = [teamScope(''), archiveScopeOf(teamScope(''))];
  // `\`` follows `_`: just past every id that starts `my_`.
  const pastOwn = (prefix: string) => `${prefix}my\``;
  const teams = prefixes.flatMap((prefix) => {
    const start = startOf(prefix, now);
    return [
      { prefix, from: start, to: `${prefix}${OWN}` },
      { prefix, from: pastOwn(prefix), to: pastEvery(prefix) },
      { prefix, from: prefix, to: `${start}!` },
    ];
  });
  const people = prefixes.flatMap((prefix) => {
    const start = ownStartOf(prefix, now);
    return [
      { prefix, from: start, to: pastOwn(prefix) },
      { prefix, from: `${prefix}${OWN}`, to: `${start}!` },
    ];
  });
  return [
    ...teams.map((range) => ({ ...range, upTo: TEAMS_PER_RUN })),
    ...people.map((range) => ({ ...range, upTo: TEAMS_PER_RUN + OWN_PER_RUN })),
  ];
}

/** The frequent cron: every team the index holds items or folders for, up to TEAMS_PER_RUN, asked about and, where
 *  accounts names it as deleted, its work handed back. */
export async function sweepDeletedTeams(env: Env, now = Date.now()): Promise<TeamsReturned> {
  if (!env.MERGE_KEY?.trim()) return { ...none(), done: false };
  const budget = budgetOf(CRON_BUDGET);
  // Spaces ending as their person chose, first: somebody is waiting for these.
  const ending = await unfinishedEnds(env, TEAMS_PER_CALL, now);
  // One of them waiting on another service keeps no team waiting.
  const ends = ending.length > 0 ? await returnTeamsWork(env, ending, budget) : none();
  const out: TeamsReturned = { ...ends, done: true };
  let teams = 0;
  for (const range of sweepRanges(now)) {
    const { prefix, to } = range;
    let after: string = range.from;
    for (;;) {
      if (spent(budget) || teams >= range.upTo) return { ...out, done: false };
      budget.calls--;
      const { results } = await env.INDEX_DB.prepare(HELD_SQL)
        .bind(after, to, TEAMS_PER_CALL)
        .all<{ scope: string }>();
      if (results.length > 0) {
        const asked = results.map((r) => r.scope.slice(prefix.length)).filter(isId);
        teams += results.length;
        await returnTeamsWork(env, asked, budget, out);
        // Accounts can't say, or the budget is spent: the next run asks again.
        if (!out.done) return out;
        after = results.at(-1)!.scope;
      }
      if (results.length < TEAMS_PER_CALL) break;
    }
  }
  return { ...out, done: ends.done };
}
