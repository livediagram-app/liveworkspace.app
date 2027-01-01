// A person's own space ending as they chose (liveworkspace/docs/specs/003-accounts/ending-a-space.md "Where the files go"):
// the files they made in it go to another space of theirs, or are deleted for good. deleted-teams.ts empties a deleted
// space, and does this first; everyone else's files, and whatever is left, go home from there.
//
// Deleting for good can't be undone, so what it takes is written down as they are told how many (`space_end_lists`, one a
// request), and nothing else is ever taken: each file is deleted only while it is on that list, theirs and still in the
// space, and only once accounts names the very list they agreed to (`ticket`).

import { budgetSpent, type Budget } from './budget';
import { archiveScopeOf, isMergeCaller, ownSpaceOf, privateArchiveScope, teamScope } from './auth';
import { isId } from './codec';
import { hostedPassStatements } from './connection-rows';
import { goneConnectionsStatement } from './connection-trash';
import type { PersonContext } from './context';
import { askNewOrganisation, movedCourseStatements } from './courses';
import { sendDriveSignals } from './drive';
import type { Env } from './env';
import { eventId } from './events';
import { inTeamNow } from './fresh-teams';
import { badRequest, forbidden, json, notFound, readObject, unauthorized } from './http';
import { keepMadeSpaces } from './item-call-sweep';
import { myWorkId } from './my-work';
import { MADE_BY_BACK, MADE_BY_HELD, MADE_BY_LEFT, MAKER, settleMakers, UNKNOWN } from './makers';
import {
  handToMakers,
  keepWithinReach,
  placeOf,
  settleOwnerSpace,
  settleOwnSpace,
  tellMedia,
} from './own-spaces';
import { spacesEnded } from './own-spaces-now';
import { tellPictures } from './picture-moves';

// Files a batch.
const CHUNK = 200;
// How long a list nobody agreed to is kept: a deletion refused after it, or a page closed on the question.
const UNUSED_MS = 7 * 24 * 60 * 60 * 1000;

/** What accounts says was chosen (its teams/ending.ts). */
export type SpaceEnd = {
  personId: string;
  choice: 'move' | 'delete';
  to: string | null;
  ticket: string | null;
};

const idOrNull = (value: unknown): string | null => (isId(value) ? value : null);

export function readSpaceEnd(value: unknown): SpaceEnd | null {
  const end = value as Partial<Record<keyof SpaceEnd, unknown>> | null | undefined;
  if (!isId(end?.personId) || (end.choice !== 'move' && end.choice !== 'delete')) return null;
  return {
    personId: end.personId,
    choice: end.choice,
    to: idOrNull(end.to),
    ticket: idOrNull(end.ticket),
  };
}

// What only `personId` sees of their own space (auth.ts): archived before spaces had an Archive, or theirs again since.
// Where the files of it are: live, archived, and those, with anything still in the old form.
const ownScopesOf = (spaceId: string, personId: string): string[] => [
  ...movedScopesOf(spaceId, personId),
  privateArchiveScope(personId),
];
// What a move takes: never what only they see, which would be everyone's in the space it went to.
const movedScopesOf = (spaceId: string, personId: string): string[] => [
  ...spaceScopesOf(spaceId),
  `p:${personId}`,
  archiveScopeOf(`p:${personId}`),
];
const spaceScopesOf = (spaceId: string): string[] => [
  teamScope(spaceId),
  archiveScopeOf(teamScope(spaceId)),
];

// Each index of the items holds either the live ones or the Trash's, so a read of a scope names both.
const heldIn = (scopes: string, and: string) =>
  `SELECT id FROM items WHERE scope IN (SELECT value FROM json_each(${scopes})) AND trashed_at IS NULL AND ${and}
   UNION ALL SELECT id FROM items WHERE scope IN (SELECT value FROM json_each(${scopes})) AND trashed_at IS NOT NULL AND ${and}`;

// Theirs, as SQL: held as the person's, and made by nobody else (makers.ts).
const THEIRS = (person: string) => `owner_id = ${person} AND ${MAKER('items')} IS NULL`;
// Of those, the ones other people may have made, with nothing left to say so.
const PERHAPS = (person: string) => `${THEIRS(person)} AND ${UNKNOWN('items')}`;

/** `GET /spaces/:id/ending`: how many files the reader made in a space, and how many others did, for the page that asks what
 *  is to become of them. Their own space's count is all a deletion for good takes; `unknown` of it may be other people's. */
export async function readEnding(ctx: PersonContext, spaceId: string): Promise<Response> {
  const { env, person } = ctx;
  if (person.kind !== 'account' || person.app) return forbidden();
  if (!(await inTeamNow(env, person, spaceId))) return notFound();
  const own = ownSpaceOf(person) === spaceId;
  const scopes = JSON.stringify(own ? ownScopesOf(spaceId, person.id) : spaceScopesOf(spaceId));
  const row = await env.INDEX_DB.prepare(
    `SELECT (SELECT COUNT(*) FROM (${heldIn('?1', THEIRS('?3'))})) AS mine,
       (SELECT COUNT(*) FROM (${heldIn('?2', `NOT (${THEIRS('?3')})`)})) AS others,
       (SELECT COUNT(*) FROM (${heldIn('?1', PERHAPS('?3'))})) AS unknown`,
  )
    .bind(scopes, JSON.stringify(spaceScopesOf(spaceId)), person.id)
    .first<{ mine: number; others: number; unknown: number }>();
  return json({ mine: row!.mine, others: row!.others, unknown: row!.unknown });
}

/** `POST /internal/space-end {spaceId, personId, count, unknown?}`, with accounts' key, before it deletes `personId`'s own space with
 *  its files: which they are is written down under a ticket of this request's own, while there are as many as they were
 *  told, and as many of those that other people may have made: nobody who wasn't told of them deletes them. Else `409
 *  files_changed`, with how many there are, and nothing is. No other request's list is touched. */
export async function handleSpaceEnd(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  if (!(await isMergeCaller(request, env))) return unauthorized();
  const body = await readObject(request);
  const { spaceId, personId, count, unknown = 0 } = body ?? {};
  if (
    !isId(spaceId) ||
    !isId(personId) ||
    !Number.isSafeInteger(count) ||
    !Number.isSafeInteger(unknown)
  )
    return badRequest();
  const db = env.INDEX_DB;
  const ticket = crypto.randomUUID();
  const scopes = JSON.stringify(ownScopesOf(spaceId, personId));
  const theirs = heldIn('?1', THEIRS('?2'));
  const perhaps = heldIn('?1', PERHAPS('?2'));
  const [, , counted] = await db.batch<{ n: number; unknown: number }>([
    db
      .prepare(
        `INSERT INTO space_end_lists (ticket, space_id, person_id, asked_at) SELECT ?3, ?4, ?2, ?5
         WHERE (SELECT COUNT(*) FROM (${theirs})) = ?6 AND (SELECT COUNT(*) FROM (${perhaps})) = ?7`,
      )
      .bind(scopes, personId, ticket, spaceId, Date.now(), count, unknown),
    db
      .prepare(
        `INSERT INTO space_end_items (ticket, item_id) SELECT ?3, id FROM (${theirs})
         WHERE EXISTS (SELECT 1 FROM space_end_lists WHERE ticket = ?3)`,
      )
      .bind(scopes, personId, ticket),
    db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM (${theirs})) AS n, (SELECT COUNT(*) FROM (${perhaps})) AS unknown`,
      )
      .bind(scopes, personId),
  ]);
  const now = counted!.results[0]!;
  if (now.n !== count || now.unknown !== unknown)
    return json({ error: 'files_changed', files: now.n, unknown: now.unknown }, { status: 409 });
  return json({ ticket });
}

/** Spaces whose end isn't finished here, for the cron: one whose files have all gone may still have its pictures to tell
 *  media of. Those under way first, then any somebody was asked about, as the word of its end may never have come. Lists
 *  nobody agreed to in a week go. */
export async function unfinishedEnds(env: Env, limit: number, now = Date.now()): Promise<string[]> {
  const { results } = await env.INDEX_DB.prepare(
    `SELECT id FROM (SELECT space_id AS id, 0 AS turn, asked_at FROM space_ends
       UNION ALL SELECT space_id, 1, asked_at FROM space_end_lists)
     GROUP BY id ORDER BY MIN(turn), MIN(asked_at) LIMIT ?`,
  )
    .bind(limit)
    .all<{ id: string }>();
  await env.INDEX_DB.prepare('DELETE FROM space_end_lists WHERE asked_at < ?')
    .bind(now - UNUSED_MS)
    .run();
  return results.map((row) => row.id);
}

/** Notes that the space's end is under way, until `finishEnd`, and that what somebody else made in it is theirs, where the
 *  cron has not settled that yet (makers.ts). */
export const beginEnd = async (env: Env, spaceId: string, end: SpaceEnd): Promise<void> => {
  const db = env.INDEX_DB;
  await db.batch([
    db
      .prepare(
        `INSERT INTO space_ends (space_id, person_id, asked_at) VALUES (?, ?, ?)
         ON CONFLICT (space_id) DO NOTHING`,
      )
      .bind(spaceId, end.personId, Date.now()),
    ...settleMakers(db, end.personId),
  ]);
};

/** Deletes for good the files on the list they agreed to, and answers how many went, and whether none is left. */
export async function deleteTheirs(
  env: Env,
  budget: Budget,
  spaceId: string,
  end: SpaceEnd,
): Promise<{ items: number; done: boolean }> {
  const db = env.INDEX_DB;
  const scopes = JSON.stringify(ownScopesOf(spaceId, end.personId));
  let items = 0;
  for (;;) {
    if (budgetSpent(budget)) return { items, done: false };
    budget.calls -= 2;
    // `here`: still theirs and in the space. One moved out since they were told, or no longer theirs, loses nothing.
    const { results } = await db
      .prepare(
        `SELECT l.item_id AS id, i.id IS NOT NULL AS here FROM space_end_items l
         JOIN space_end_lists s ON s.ticket = l.ticket
         LEFT JOIN items i ON i.id = l.item_id AND i.owner_id = ?3 AND i.scope IN (SELECT value FROM json_each(?4))
         WHERE l.ticket = ?1 AND s.space_id = ?2 AND s.person_id = ?3 LIMIT ?5`,
      )
      .bind(end.ticket, spaceId, end.personId, scopes, CHUNK)
      .all<{ id: string; here: number }>();
    if (results.length === 0) return { items, done: true };
    const ids = JSON.stringify(results.flatMap((r) => (r.here ? [r.id] : [])));
    // Held to again as it is written.
    const still = `id IN (SELECT value FROM json_each(?1)) AND owner_id = ?2
      AND scope IN (SELECT value FROM json_each(?3))`;
    const now = Date.now();
    const written = await db.batch([
      ...hostedPassStatements(db, ids),
      goneConnectionsStatement(db, ids),
      db
        .prepare(
          `INSERT INTO purge_tombstones (item_id, app, created_at) SELECT id, app, ?4 FROM items WHERE ${still}
           ON CONFLICT (item_id) DO NOTHING`,
        )
        .bind(ids, end.personId, scopes, now),
      // Counted by RETURNING: `changes` would count the rows its foreign keys touch too.
      db.prepare(`DELETE FROM items WHERE ${still} RETURNING id`).bind(ids, end.personId, scopes),
      db
        .prepare(
          'DELETE FROM space_end_items WHERE ticket = ? AND item_id IN (SELECT value FROM json_each(?))',
        )
        .bind(end.ticket, JSON.stringify(results.map((r) => r.id))),
    ]);
    items += written.at(-2)!.results.length;
  }
}

// The folders of the space `?1` (its scope) that hold, at any depth, something left in it.
const HOLDING = `WITH RECURSIVE holding(id) AS (
    SELECT i.folder_id FROM items i WHERE i.scope = ?1 AND i.trashed_at IS NULL AND i.folder_id IS NOT NULL
    UNION SELECT i.folder_id FROM items i WHERE i.scope = ?1 AND i.trashed_at IS NOT NULL AND i.folder_id IS NOT NULL
    UNION SELECT f.parent_id FROM folders f JOIN holding h ON f.id = h.id WHERE f.parent_id IS NOT NULL)`;

/** Moves what is left in the space to the one they picked, with the folders it is in: the files they made, and any whose
 *  maker has no account any more (`owners` names all of those). What only they see (`a:<them>`) isn't in any space, and
 *  stays as it is. A folder goes in one write with everything above and in it,
 *  and before its files, which nobody sees in between. */
export async function moveTheirs(
  env: Env,
  budget: Budget,
  spaceId: string,
  end: SpaceEnd & { to: string },
  owners: readonly string[],
): Promise<{ items: number; done: boolean }> {
  const db = env.INDEX_DB;
  const from = teamScope(spaceId);
  // Into somebody's My Work not converted yet, a file is its owner's, as every file there is (own-spaces.ts). Read again
  // for each batch, which ends by giving what it wrote the new form should that space have converted in between.
  const placeNow = () => placeOf(env, { id: end.personId }, end.to);
  const first = await placeNow();
  budget.calls -= 2;
  await db.batch([
    db
      .prepare(
        `UPDATE folders SET team_id = ?2, scope = ?3, owner_id = CASE WHEN ?2 IS NULL THEN ?4 ELSE owner_id END,
         parent_id = CASE WHEN parent_id IN (${HOLDING} SELECT id FROM holding) THEN parent_id END
       WHERE scope = ?1 AND id IN (${HOLDING} SELECT id FROM holding)`,
      )
      .bind(from, first.teamId, first.scope, first.ownerId),
    ...(first.teamId === null ? [settleOwnerSpace(db, 'folders', first.ownerId)] : []),
  ]);
  const scopes = JSON.stringify(movedScopesOf(spaceId, end.personId));
  const whose = JSON.stringify(owners);
  let items = 0;
  for (;;) {
    if (budgetSpent(budget)) return { items, done: false };
    budget.calls -= 2;
    const { results } = await db
      .prepare(`${heldIn('?1', 'owner_id IN (SELECT value FROM json_each(?2))')} LIMIT ?3`)
      .bind(scopes, whose, CHUNK)
      .all<{ id: string }>();
    if (results.length === 0) return { items, done: true };
    budget.calls--;
    const place = await placeNow();
    const detail = JSON.stringify({ folderName: null, teamId: place.teamId, fromTeamId: spaceId });
    const at = Date.now();
    const list = results.map((r) => r.id);
    const ids = JSON.stringify(list);
    const still = `scope IN (SELECT value FROM json_each(?1)) AND owner_id IN (SELECT value FROM json_each(?2))`;
    const madeBy =
      place.teamId !== null
        ? MADE_BY_LEFT
        : place.ownerId === end.personId
          ? MADE_BY_BACK('?7')
          : MADE_BY_HELD('CASE WHEN ?6 <> ?7 THEN ?7 END');
    const written = await db.batch<{ id: string }>([
      db
        .prepare(
          `INSERT INTO events (id, app, item_id, actor_id, actor_name, type, title, detail, occurred_at)
           SELECT json_extract(e.value, '$[1]'), i.app, i.id, NULL, NULL, 'moved', i.title,
             CASE WHEN ?6 IS NULL OR i.owner_id = ?6 THEN ?4 ELSE json_set(?4, '$.fromOwnerId', i.owner_id) END, ?5
           FROM json_each(?3) e JOIN items i ON i.id = json_extract(e.value, '$[0]')
           WHERE i.scope IN (SELECT value FROM json_each(?1)) AND i.owner_id IN (SELECT value FROM json_each(?2))`,
        )
        .bind(
          scopes,
          whose,
          JSON.stringify(list.map((id) => [id, eventId(at)])),
          detail,
          at,
          // Held as its owner's there from now on: whose it was is kept, so it can go home to them (makers.ts).
          place.teamId === null ? place.ownerId : null,
        ),
      db
        .prepare(
          `UPDATE items SET made_by = ${madeBy},
             team_id = ?4, scope = CASE WHEN archived_at IS NULL THEN '' ELSE 'a:' END || ?5,
             folder_id = CASE WHEN EXISTS (SELECT 1 FROM folders f WHERE f.id = items.folder_id
               AND (f.scope = ?5 OR (?4 IS NULL AND f.scope = 't:' || (
                 SELECT o.space_id FROM own_spaces o WHERE o.person_id = ?6)))) THEN folder_id END,
             owner_id = CASE WHEN ?4 IS NULL THEN ?6 WHEN owner_id = ?7 THEN owner_id ELSE ?7 END
           WHERE id IN (SELECT value FROM json_each(?3)) AND ${still} RETURNING id`,
        )
        .bind(scopes, whose, ids, place.teamId, place.scope, place.ownerId, end.personId),
      ...(place.teamId ? movedCourseStatements(db, list, place.teamId) : []),
      keepMadeSpaces(db, list),
      settleOwnSpace(db, 'items', ids),
      handToMakers(db, ids),
    ]);
    items += written[1]!.results.length;
    if (place.teamId)
      await askNewOrganisation(env, list, place.teamId).catch((error: unknown) =>
        console.warn('[index] moved courses not asked', { error: String(error) }),
      );
    // Its Drive sync reads the whole of the space they went to again.
    await sendDriveSignals(env, [place.teamId ?? myWorkId(place.ownerId)], at, { full: true });
  }
}

/** The last of it, once no file is left to see to: the space's pictures and saved shapes, which media holds, follow the
 *  choice; what only its person sees has a space of theirs to be found in; and accounts hears that it is over, so it is
 *  never asked for again. `end` null: nothing was chosen, or it no longer stands and the files went home. False while
 *  another service can't take its part, and the end is still to finish. */
export async function finishEnd(env: Env, spaceId: string, end: SpaceEnd | null): Promise<boolean> {
  const db = env.INDEX_DB;
  const personId =
    end?.personId ??
    (
      await db
        .prepare('SELECT person_id AS id FROM space_ends WHERE space_id = ?')
        .bind(spaceId)
        .first<{ id: string }>()
    )?.id;
  if (!personId) return true;
  if (end) {
    // Pictures a file places go where it went, for everyone there, before the rest go as only this person's to see.
    await tellPictures(env);
    if (env.MEDIA && env.INDEX_KEY_MEDIA?.trim()) {
      const told = await tellMedia(env, {
        personId,
        ownSpaceId: spaceId,
        op: 'end',
        to: end.choice === 'move' ? end.to : null,
      });
      if (!told.ok) return false;
    }
  }
  if (!(await keepWithinReach(env, personId, spaceId)) || !(await spacesEnded(env, [spaceId])))
    return false;
  await db.batch(
    ['space_ends', 'space_end_lists'].map((table) =>
      db.prepare(`DELETE FROM ${table} WHERE space_id = ?`).bind(spaceId),
    ),
  );
  return true;
}
