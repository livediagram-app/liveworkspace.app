// A person's own space in the index (liveworkspace/docs/specs/003-accounts/blueprints/own-space.md): the space a request
// by them means when it names none, and the two forms its rows can be in until every account is converted.
//
//   - the old form: `owner_id` them, no team, scope `p:<them>` (`a:p:<them>` archived);
//   - the new form: `team_id` the space, scope `t:<space>` (`a:t:<space>`), `owner_id` whoever made it.
//
// Both are the space `my_<them>`. A row is written in the new form once `own_spaces` holds its owner, which
// `settleOwnSpace` sees to at the end of every batch that may leave one in the old, so no race makes another.

import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { isMergeCaller, type Person } from './auth';
import { budgetSpent, type Budget } from './budget';
import { isId } from './codec';
import type { Env } from './env';
import { MAKER, settleMakers, STILL_UNKNOWN } from './makers';
import { badRequest, json, notFound, readObject, unauthorized } from './http';
import { readyOwnSpaces } from './own-spaces-now';

type Db = D1Database;

export type OwnSpaceRow = { person_id: string; space_id: string; converted_at: number };

/** A person's own space as the index holds it, or null while what they have is in the old form. */
export async function ownSpaceRow(env: Env, personId: string): Promise<OwnSpaceRow | null> {
  return env.INDEX_DB.prepare('SELECT * FROM own_spaces WHERE person_id = ?')
    .bind(personId)
    .first<OwnSpaceRow>();
}

/** Whether a space is one somebody has as their own: in no organisation, so nothing an organisation turns off reaches it. */
export async function isOwnSpace(env: Env, spaceId: string): Promise<boolean> {
  const row = await env.INDEX_DB.prepare('SELECT 1 AS y FROM own_spaces WHERE space_id = ?')
    .bind(spaceId)
    .first();
  return row !== null;
}

export type Place = { ownerId: string; teamId: string | null; scope: string };

/** What a row made by `person` in `teamId` (null: their own space) stores. Their own is the one kept here, or the one their
 *  token names when the two differ and the one here is what was made for them: someone taken out of that never goes back
 *  to it as their own, so the token is the newer, and what they make next is never left in the space they were taken out
 *  of. */
export async function placeOf(
  env: Env,
  person: Pick<Person, 'id' | 'own'>,
  teamId: string | null,
): Promise<Place> {
  const personId = person.id;
  // Whose own space it is made in, where the space has an old form.
  const whose = teamId === null ? personId : myWorkOwner(teamId);
  if (whose === null) return { ownerId: personId, teamId, scope: `t:${teamId}` };
  const held = await ownSpaceRow(env, whose);
  if (!held) return { ownerId: whose, teamId: null, scope: `p:${whose}` };
  const theirs = held.space_id === myWorkId(whose) ? (person.own ?? held.space_id) : held.space_id;
  const space = teamId ?? theirs;
  return { ownerId: personId, teamId: space, scope: `t:${space}` };
}

/** Before something is put in `person`'s own space on purpose (a file moved there, a folder made there): somebody with none
 *  has one again from now on (ending-a-space.md), and it is the one named here. Accounts is asked each time: they may have
 *  left the one their token and this index still call theirs, and nothing may land there. */
export async function haveOwnSpace(env: Env, person: Person): Promise<void> {
  if (person.kind !== 'account') return;
  const held = await ownSpaceRow(env, person.id);
  if (!held || !(await readyOwnSpaces(env, [person.id]))) return;
  const now = (await ownSpaceRow(env, person.id))!.space_id;
  // An accounts that can't say yet changes nothing here, and the token may name a newer one.
  if (now === held.space_id && now === myWorkId(person.id) && person.own) return;
  person.own = now;
  person.teams = person.teams.filter((id) => id !== now);
}

const HOME = (table: string) =>
  `(SELECT o.space_id FROM own_spaces o WHERE o.person_id = ${table}.owner_id)`;

// A file somebody else made is theirs as soon as it is in an ordinary space (makers.ts). A folder is no one person's.
const MADE_BY = (table: 'items' | 'folders') =>
  table === 'items'
    ? `owner_id = COALESCE(${MAKER('items')}, owner_id), made_by = ${STILL_UNKNOWN},`
    : '';

/** For the end of a batch that may leave rows in the old form: those of `ids` whose owner is converted take the new one.
 *  What an owner alone saw (`a:<owner>`) is `openPrivateArchive`'s. */
export function settleOwnSpace(
  db: Db,
  table: 'items' | 'folders',
  ids: readonly string[] | string,
): D1PreparedStatement {
  const archived =
    table === 'items' ? "CASE WHEN archived_at IS NULL THEN '' ELSE 'a:' END ||" : '';
  return db
    .prepare(
      `UPDATE ${table} SET ${MADE_BY(table)} team_id = ${HOME(table)}, scope = ${archived} 't:' || ${HOME(table)}
       WHERE id IN (SELECT value FROM json_each(?)) AND team_id IS NULL
         AND scope IN ('p:' || owner_id, 'a:p:' || owner_id) AND ${HOME(table)} IS NOT NULL`,
    )
    .bind(typeof ids === 'string' ? ids : JSON.stringify(ids));
}

/** SQL: an account other than its owner is still named as the maker of a row of `items` in its owner's own space: one the
 *  owner took out before they were converted and has just brought back (makers.ts `MADE_BY_BACK`). */
export const HANDED_OVER = `UPDATE items SET owner_id = made_by, made_by = NULL
   WHERE id IN (SELECT value FROM json_each(?)) AND team_id = ${HOME('items')}
     AND substr(made_by, 1, 5) = 'user_' AND made_by <> owner_id`;

/** For the end of a batch that puts files of its owner's into that owner's own space: whose each is there is whoever made
 *  it, as if it had been there when they were converted. */
export const handToMakers = (db: Db, ids: readonly string[] | string): D1PreparedStatement =>
  db.prepare(HANDED_OVER).bind(typeof ids === 'string' ? ids : JSON.stringify(ids));

/** The same for everything one person has: a guest's work that has just become theirs. */
export function settleOwnerSpace(
  db: Db,
  table: 'items' | 'folders',
  ownerId: string,
): D1PreparedStatement {
  const archived =
    table === 'items' ? "CASE WHEN archived_at IS NULL THEN '' ELSE 'a:' END ||" : '';
  return db
    .prepare(
      `UPDATE ${table} SET team_id = ${HOME(table)}, scope = ${archived} 't:' || ${HOME(table)}
       WHERE owner_id = ?1 AND team_id IS NULL AND scope IN ('p:' || ?1, 'a:p:' || ?1)
         AND ${HOME(table)} IS NOT NULL`,
    )
    .bind(ownerId);
}

// Ids a private Archive can be named after: `a:p:` and `a:t:` are spaces' own.
const PRIVATE_ARCHIVES = `((scope >= 'a:user_' AND scope < 'a:user\`') OR (scope >= 'a:guest_' AND scope < 'a:guest\`'))`;
// Files a batch.
const ARCHIVES_PER_BATCH = 200;

/** What its owner alone saw in their Archive (auth.ts `privateArchiveScope`) joins their own space's Archive, for everyone
 *  in it (own-space.md "What was private joins the space"), in whichever form the space is. `ids`: a JSON array. Kept for
 *  putting back as archived in the old form, never as theirs alone again. */
export const openPrivateArchive = (
  db: Db,
  ids: string,
  now = Date.now(),
): D1PreparedStatement[] => [
  db
    .prepare(
      `UPDATE items SET scope = 'a:p:' || owner_id
       WHERE id IN (SELECT value FROM json_each(?1)) AND scope = 'a:' || owner_id AND team_id IS NULL`,
    )
    .bind(ids),
  db
    .prepare(
      `INSERT INTO own_space_undo (person_id, what, row_id, owner_id, team_id, scope, made_by)
       SELECT owner_id, 'item', id, owner_id, NULL, scope, ${MAKER('items')} FROM items
        WHERE id IN (SELECT value FROM json_each(?1)) AND scope = 'a:p:' || owner_id AND team_id IS NULL
          AND EXISTS (SELECT 1 FROM own_spaces o
            WHERE o.person_id = items.owner_id AND o.space_id = 'my_' || o.person_id AND o.converted_at <= ?2)
       ON CONFLICT DO NOTHING`,
    )
    .bind(ids, now),
  settleOwnSpace(db, 'items', ids),
];

/** The frequent cron's: every private Archive left, a batch at a time while the budget lasts. Once none is, two reads of an
 *  index that find nothing. Answers how many files it opened, and whether any may be left. */
export async function openPrivateArchives(
  env: Env,
  budget: Budget,
): Promise<{ files: number; left: boolean }> {
  const db = env.INDEX_DB;
  let files = 0;
  while (!budgetSpent(budget)) {
    budget.calls -= 2;
    const { results } = await db
      .prepare(
        // Each index of the items holds either the live ones or the Trash's.
        `SELECT id FROM items WHERE ${PRIVATE_ARCHIVES} AND trashed_at IS NULL
         UNION ALL SELECT id FROM items WHERE ${PRIVATE_ARCHIVES} AND trashed_at IS NOT NULL LIMIT ?`,
      )
      .bind(ARCHIVES_PER_BATCH)
      .all<{ id: string }>();
    if (results.length === 0) return { files, left: false };
    await db.batch(openPrivateArchive(db, JSON.stringify(results.map((row) => row.id))));
    files += results.length;
  }
  return { files, left: true };
}

/** What a person's space holds, in both forms together. `archived` counts
 *  `alone` in: archived before spaces had an Archive and still its owner's only, which joins the space's Archive whenever it is
 *  settled, so the count is the same before and after. `old`: how much of it is still in the old form. */
export type OwnSpaceCounts = {
  live: number;
  trashed: number;
  archived: number;
  folders: number;
  alone: number;
  old: number;
};

export async function countOwnSpace(env: Env, personId: string): Promise<OwnSpaceCounts> {
  const space = myWorkId(personId);
  const db = env.INDEX_DB;
  const scopes = JSON.stringify([`p:${personId}`, `t:${space}`]);
  const archives = JSON.stringify([`a:p:${personId}`, `a:t:${space}`, `a:${personId}`]);
  const n = 'SELECT COUNT(*) AS n FROM';
  const among = 'scope IN (SELECT value FROM json_each(?))';
  const rows = await db.batch<{ n: number }>([
    db.prepare(`${n} items WHERE ${among} AND trashed_at IS NULL`).bind(scopes),
    // The Trash holds what was archived and then deleted too, as GET /trash does.
    db
      .prepare(`${n} items WHERE ${among} AND trashed_at IS NOT NULL`)
      .bind(JSON.stringify([...JSON.parse(scopes), ...JSON.parse(archives)])),
    db.prepare(`${n} items WHERE ${among} AND trashed_at IS NULL`).bind(archives),
    db.prepare(`${n} folders WHERE ${among}`).bind(scopes),
    db.prepare(`${n} items WHERE scope = ?1 AND owner_id = ?2`).bind(`a:${personId}`, personId),
    db
      .prepare(
        `SELECT (${n} items WHERE owner_id = ?1 AND team_id IS NULL AND scope IN ('p:' || ?1, 'a:p:' || ?1))
           + (${n} folders WHERE owner_id = ?1 AND team_id IS NULL) AS n`,
      )
      .bind(personId),
  ]);
  const [live, trashed, archived, folders, alone, old] = rows.map((r) => r.results[0]!.n);
  return {
    live: live!,
    trashed: trashed!,
    archived: archived!,
    folders: folders!,
    alone: alone!,
    old: old!,
  };
}

/** Sets which space is someone's own. Theirs already converted keeps when it was. */
const pointAt = (db: Db, personId: string, spaceId: string, now: number) =>
  db
    .prepare(
      `INSERT INTO own_spaces (person_id, space_id, converted_at) VALUES (?1, ?2, ?3)
       ON CONFLICT (person_id) DO UPDATE SET space_id = excluded.space_id`,
    )
    .bind(personId, spaceId, now);

const OLD_ITEMS = `owner_id = ?1 AND team_id IS NULL AND scope IN ('p:' || ?1, 'a:p:' || ?1)`;
const OLD_FOLDERS = `owner_id = ?1 AND team_id IS NULL AND scope = 'p:' || ?1`;

/**
 * Everything of `personId`'s in the old form takes the new one, in the space made for them, and `ownSpaceId` is their
 * own from now on. A file somebody else made there is that person's from here on (makers.ts). One batch: their folders and files are never apart, and a crash leaves either form whole. Run again,
 * it finds only what was written since. Nothing says a file moved, for it hasn't.
 */
export async function convertOwnSpace(
  env: Env,
  personId: string,
  ownSpaceId: string,
  now = Date.now(),
): Promise<void> {
  const db = env.INDEX_DB;
  // Anything left in the old form is in the space made for them; once they are out of that one, whatever still turns up
  // is theirs alone, and never goes to the people in it.
  const held = await ownSpaceRow(env, personId);
  const space = held?.space_id ?? myWorkId(personId);
  await db.batch([
    ...settleMakers(db, personId, now),
    // What only they saw is archived in their space like anything else, from here on.
    db
      .prepare(
        `UPDATE items SET scope = 'a:p:' || ?1 WHERE scope = 'a:' || ?1 AND owner_id = ?1 AND team_id IS NULL`,
      )
      .bind(personId),
    db
      .prepare(
        `INSERT INTO own_space_undo (person_id, what, row_id, owner_id, team_id, scope, made_by)
         SELECT ?1, 'item', id, owner_id, team_id, scope, ${MAKER('items')} FROM items WHERE ${OLD_ITEMS}
         ON CONFLICT DO UPDATE SET owner_id = excluded.owner_id, team_id = excluded.team_id, scope = excluded.scope,
           made_by = excluded.made_by`,
      )
      .bind(personId),
    db
      .prepare(
        `INSERT INTO own_space_undo (person_id, what, row_id, owner_id, team_id, scope)
         SELECT ?1, 'folder', id, owner_id, team_id, scope FROM folders WHERE ${OLD_FOLDERS}
         ON CONFLICT DO UPDATE SET owner_id = excluded.owner_id, team_id = excluded.team_id, scope = excluded.scope`,
      )
      .bind(personId),
    db
      .prepare(
        `UPDATE items SET ${MADE_BY('items')} team_id = ?2, scope = CASE WHEN scope = 'p:' || ?1 THEN 't:' || ?2 ELSE 'a:t:' || ?2 END
         WHERE ${OLD_ITEMS}`,
      )
      .bind(personId, space),
    db
      .prepare(`UPDATE folders SET team_id = ?2, scope = 't:' || ?2 WHERE ${OLD_FOLDERS}`)
      .bind(personId, space),
    pointAt(db, personId, ownSpaceId, now),
  ]);
}

/**
 * Puts an account back: each row converted that is still in the space, under the owner it had or whoever made it, returns to
 * the old form
 * (its Archive kept: a file archived since stays archived). A file made in the space since, or by somebody else in it,
 * was never in the old form and stays, as does a folder one of those is in, with everything in it: a file and its folder
 * are never apart. Answers how many rows stay. The pointer goes with the last of them; while any stays, so does the
 * pointer, and both forms go on being read.
 */
export async function putBackOwnSpace(env: Env, personId: string): Promise<{ left: number }> {
  const db = env.INDEX_DB;
  const space = myWorkId(personId);
  // Out of the space made for them, the old form would let them back into it: nothing of it is put back.
  const held = await ownSpaceRow(env, personId);
  if (held && held.space_id !== space) return { left: await leftIn(env, space) };
  // Folders that hold, at any depth, something that has no old form.
  const kept = `WITH RECURSIVE fresh(id) AS (
      SELECT f.id FROM folders f WHERE f.scope = 't:' || ?2 AND NOT EXISTS (
        SELECT 1 FROM own_space_undo u WHERE u.person_id = ?1 AND u.what = 'folder' AND u.row_id = f.id
          AND u.owner_id = f.owner_id)
      UNION SELECT i.folder_id FROM items i WHERE i.team_id = ?2 AND i.folder_id IS NOT NULL
        AND i.scope IN ('t:' || ?2, 'a:t:' || ?2) AND NOT EXISTS (
        SELECT 1 FROM own_space_undo u WHERE u.person_id = ?1 AND u.what = 'item' AND u.row_id = i.id
          AND i.owner_id IN (u.owner_id, u.made_by))),
    kept(id) AS (
      SELECT id FROM fresh
      UNION SELECT f.parent_id FROM folders f JOIN kept k ON f.id = k.id WHERE f.parent_id IS NOT NULL),
    held(id) AS (
      SELECT id FROM kept
      UNION SELECT f.id FROM folders f JOIN held h ON f.parent_id = h.id)`;
  const converted = (what: 'item' | 'folder', table: 'items' | 'folders') =>
    `EXISTS (SELECT 1 FROM own_space_undo u WHERE u.person_id = ?1 AND u.what = '${what}' AND u.row_id = ${table}.id
       AND ${table}.owner_id IN (u.owner_id, u.made_by))`;
  await db.batch([
    // The files first, while the folders still say where they are.
    db
      .prepare(
        `${kept} UPDATE items SET team_id = NULL, owner_id = ?1,
           made_by = CASE WHEN owner_id <> ?1 AND substr(owner_id, 1, 5) = 'user_' THEN owner_id ELSE ${STILL_UNKNOWN} END,
           scope = CASE WHEN scope = 't:' || ?2 THEN 'p:' || ?1 ELSE 'a:p:' || ?1 END
         WHERE team_id = ?2 AND scope IN ('t:' || ?2, 'a:t:' || ?2) AND ${converted('item', 'items')}
           AND (folder_id IS NULL OR folder_id NOT IN (SELECT id FROM held))`,
      )
      .bind(personId, space),
    db
      .prepare(
        `UPDATE folders SET team_id = NULL, scope = 'p:' || ?1
         WHERE scope = 't:' || ?2 AND ${converted('folder', 'folders')}
           AND id NOT IN (${kept} SELECT id FROM held)`,
      )
      .bind(personId, space),
    db
      .prepare(
        `DELETE FROM own_space_undo WHERE person_id = ?1 AND CASE what
           WHEN 'item' THEN NOT EXISTS (SELECT 1 FROM items i WHERE i.id = row_id AND i.team_id = ?2)
           ELSE NOT EXISTS (SELECT 1 FROM folders f WHERE f.id = row_id AND f.team_id = ?2) END`,
      )
      .bind(personId, space),
    db
      .prepare(
        `DELETE FROM own_spaces WHERE person_id = ?1
           AND NOT EXISTS (SELECT 1 FROM items WHERE scope IN ('t:' || ?2, 'a:t:' || ?2) AND trashed_at IS NULL)
           AND NOT EXISTS (SELECT 1 FROM items WHERE scope IN ('t:' || ?2, 'a:t:' || ?2) AND trashed_at IS NOT NULL)
           AND NOT EXISTS (SELECT 1 FROM folders WHERE scope = 't:' || ?2)`,
      )
      .bind(personId, space),
  ]);
  return { left: await leftIn(env, space) };
}

/** The rows in the new form in a space. */
async function leftIn(env: Env, spaceId: string): Promise<number> {
  const left = await env.INDEX_DB.prepare(
    `SELECT (SELECT COUNT(*) FROM items WHERE scope IN ('t:' || ?1, 'a:t:' || ?1) AND trashed_at IS NULL)
       + (SELECT COUNT(*) FROM items WHERE scope IN ('t:' || ?1, 'a:t:' || ?1) AND trashed_at IS NOT NULL)
       + (SELECT COUNT(*) FROM folders WHERE scope = 't:' || ?1) AS n`,
  )
    .bind(spaceId)
    .first<{ n: number }>();
  return left?.n ?? 0;
}

/** Someone's own space is another now: an admin took them out of the last one. What they have in the old form is that
 *  one's, so it is converted first, in the same batch: left as it was, it would still be theirs to open. */
export async function pointOwnSpace(
  env: Env,
  personId: string,
  ownSpaceId: string,
  now = Date.now(),
): Promise<void> {
  if (await ownSpaceRow(env, personId))
    await pointAt(env.INDEX_DB, personId, ownSpaceId, now).run();
  else await convertOwnSpace(env, personId, ownSpaceId, now);
}

/** Someone out of their own space may still have files nobody else sees (`a:<them>`, auth.ts), or that were made for them
 *  meanwhile: they have a space of their own for those, made now. Not while the last one is still ending: they go with it.
 *  `ended`: the one that has just ended, whether or not this index has heard that theirs is another. False when one is
 *  needed and accounts can't say it is made. */
export async function keepWithinReach(
  env: Env,
  personId: string,
  ended: string | null = null,
): Promise<boolean> {
  if (!personId.startsWith('user_')) return true;
  const held = `EXISTS (SELECT 1 FROM items WHERE scope = 'a:' || ?1 AND trashed_at IS NULL)
    OR EXISTS (SELECT 1 FROM items WHERE scope = 'a:' || ?1 AND trashed_at IS NOT NULL)
    OR EXISTS (SELECT 1 FROM own_spaces o JOIN items i ON i.scope IN ('t:' || o.space_id, 'a:t:' || o.space_id)
         WHERE o.person_id = ?1 AND o.space_id IS NOT ?2 AND i.trashed_at IS NULL)`;
  const row = await env.INDEX_DB.prepare(
    `SELECT 1 AS y FROM own_spaces WHERE person_id = ?1 AND (space_id <> 'my_' || ?1 OR space_id IS ?2) AND (${held})
       AND NOT EXISTS (SELECT 1 FROM space_ends WHERE person_id = ?1 AND space_id IS NOT ?2)`,
  )
    .bind(personId, ended)
    .first();
  // Not answered: an ending isn't finished until it is, and the cron finds what is held under a space not made yet.
  return !row || readyOwnSpaces(env, [personId]);
}

const OPS = ['convert', 'put_back', 'count', 'point'] as const;
// Media's alone: it opens what was one person's gallery to their space (media.md "A person's own space").
const MEDIA_OPS: readonly unknown[] = [...OPS, 'open'];
type Op = (typeof OPS)[number];

// The media service's door for the same call (liveworkspace/apps/media): accounts has no link to it, so it goes on from
// here, with the key the two share.
const MEDIA_URL = 'https://media/api/media/internal/own-space';
const MEDIA_TIMEOUT_MS = 30_000;

export async function tellMedia(env: Env, body: unknown): Promise<Response> {
  const key = env.INDEX_KEY_MEDIA?.trim();
  const away = () => json({ error: 'media_unavailable' }, { status: 503 });
  if (!env.MEDIA || !key) return away();
  try {
    const res = await env.MEDIA.fetch(MEDIA_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'x-media-app': 'index',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(MEDIA_TIMEOUT_MS),
    });
    if (res.ok) return json(await res.json());
    await res.body?.cancel();
    console.warn('[index] own space not taken by media', { status: res.status });
  } catch (error) {
    console.warn('[index] own space not taken by media', { error: String(error) });
  }
  return away();
}

/** Before a closed account's own things are deleted, while the space made for them lives on: what is left of it in the old
 *  form is made the space's, here and in media. False when media couldn't say it has. */
export async function keepOwnSpace(env: Env, personId: string, now = Date.now()): Promise<boolean> {
  const held = await ownSpaceRow(env, personId);
  const ownSpaceId = held?.space_id ?? myWorkId(personId);
  // A copy with no media service has no pictures to keep.
  if (env.MEDIA && env.INDEX_KEY_MEDIA?.trim()) {
    const told = await tellMedia(env, { personId, ownSpaceId, op: 'convert' });
    if (!told.ok) return false;
  }
  await convertOwnSpace(env, personId, ownSpaceId, now);
  return true;
}

/** `POST /internal/own-space {personId, ownSpaceId, op, service?}`, with accounts' key (blueprints/own-space.md "The one
 *  call"). `service: 'media'` passes it on. */
export async function handleOwnSpace(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  if (!(await isMergeCaller(request, env))) return unauthorized();
  const body = await readObject(request);
  const { personId, ownSpaceId, op } = body ?? {};
  if (
    !isId(personId) ||
    !/^(user|guest)_/.test(personId) ||
    !isId(ownSpaceId) ||
    !(body?.service === 'media' ? MEDIA_OPS : (OPS as readonly unknown[])).includes(op)
  ) {
    return badRequest();
  }
  if (body?.service === 'media') return tellMedia(env, { personId, ownSpaceId, op });
  const answer: Record<string, unknown> = { ok: true };
  switch (op as Op) {
    case 'convert':
      await convertOwnSpace(env, personId, ownSpaceId);
      break;
    case 'put_back':
      Object.assign(answer, await putBackOwnSpace(env, personId));
      break;
    case 'point':
      await pointOwnSpace(env, personId, ownSpaceId);
      break;
    case 'count':
      break;
  }
  // `ending`: this index may not have heard yet that a space of theirs is going, and what only they saw with it. A space
  // made to hold that now would be left empty: whoever empties the old one sees to it (space-end.ts `finishEnd`).
  if ((op === 'convert' || op === 'point') && body?.ending !== true)
    await keepWithinReach(env, personId);
  return json({ ...answer, counts: await countOwnSpace(env, personId) });
}
