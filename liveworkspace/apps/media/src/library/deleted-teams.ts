// A deleted team's Library goes, and with it the pictures of its gallery that nothing places
// (liveworkspace/docs/specs/006-media/libraries.md "Account and guest lifecycle"): its items went to their makers, and
// keep the pictures they show. Once a day the service lists the teams it holds items or pictures for and asks accounts which are
// deleted (`POST /api/account/media/teams-deleted`, ACCOUNTS_KEY_MEDIA, through the ACCOUNTS binding). Only a team
// accounts names as deleted is touched; anything else (a live team, an unknown id, no answer) keeps everything, and
// the next run asks again. Deleting a team's Library twice finds nothing the second time. A team whose pictures are
// still placed is asked about each day, and each goes on the run after its last placement does.

import { teamMediaOwner } from '@liveworkspace/media';
import type { Env } from '../env';
import { deleteUnplacedRows } from '../images';
import { NOBODY } from '../own-space/gallery';
import { deleteRows } from './store';

const DAY_MS = 24 * 60 * 60 * 1000;
// Ids per call, the accounts door's own limit (MAX_DELETED_TEAM_IDS).
export const DELETED_TEAMS_CHUNK = 100;
// Teams asked about per run, at most: fifty calls.
const DELETED_TEAMS_ASK_MAX = 5_000;
const ASK_TIMEOUT_MS = 10_000;
// Reached through the binding: the host is never looked up.
const DOOR_URL = 'https://accounts/api/account/media/teams-deleted';
// A picture this new is left for the next run: the item it was uploaded for reports it within minutes, or after a
// failed push within the hour.
export const NEW_PICTURE_MS = DAY_MS;
// R2 deletes take at most this many keys a call.
const R2_DELETE_MAX = 1_000;

type DeletedTeamsOutcome =
  | { skipped: true }
  | { skipped: false; asked: number; teams: number; items: number; pictures: number };

// The teams this service holds a Library item or a gallery picture for, sorted, at most DELETED_TEAMS_ASK_MAX: with
// more, each day (`day`, counted from the epoch) asks the next page of them, so every team is asked about in turn. The gallery owners are read as a
// range ('team:' up to 'team;', the next character) so the owner index serves it.
export async function heldTeams(
  env: Env,
  day = Math.floor(Date.now() / DAY_MS),
  max = DELETED_TEAMS_ASK_MAX,
): Promise<string[]> {
  const { results } = await env.MEDIA_DB.prepare(
    `WITH held AS (
       SELECT scope_id AS id FROM library_items WHERE scope = 'team'
       UNION
       SELECT substr(owner, 6) AS id FROM images WHERE owner >= 'team:' AND owner < 'team;'
     )
     SELECT id FROM held ORDER BY id
     LIMIT ?1 OFFSET ?1 * (?2 % MAX(1, ((SELECT COUNT(*) FROM held) + ?1 - 1) / ?1))`,
  )
    .bind(max, day)
    .all<{ id: string }>();
  return results.map((r) => r.id).filter((id) => id.length > 0);
}

// Those of `ids` accounts says are deleted, or null when it didn't answer.
async function askAccounts(
  accounts: Fetcher,
  key: string,
  ids: string[],
): Promise<string[] | null> {
  try {
    const response = await accounts.fetch(DOOR_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ids }),
      signal: AbortSignal.timeout(ASK_TIMEOUT_MS),
    });
    if (!response.ok) {
      await response.body?.cancel();
      console.warn('[library] deleted teams not answered', { status: response.status });
      return null;
    }
    const body = (await response.json().catch(() => null)) as { deleted?: unknown } | null;
    if (!Array.isArray(body?.deleted)) {
      console.warn('[library] deleted teams not answered', { status: 'invalid_body' });
      return null;
    }
    // Only an id that was asked about counts.
    const asked = new Set(ids);
    return body.deleted.filter((id): id is string => typeof id === 'string' && asked.has(id));
  } catch (error) {
    console.warn('[library] deleted teams not answered', {
      status: error instanceof Error ? error.name : 'fetch_failed',
    });
    return null;
  }
}

// One deleted team's Library items, with their picture references, then the pictures of its gallery nothing places,
// rows and bytes. What only one person saw there is not the team's to lose: they may still have an account (one that
// closes takes its own, own-space/forget.ts). What its person deleted for good (`NOBODY`) goes with the rest.
async function deleteTeamLibrary(
  env: Env,
  bucket: R2Bucket | undefined,
  teamId: string,
): Promise<{ items: number; pictures: number }> {
  const { results } = await env.MEDIA_DB.prepare(
    `SELECT id FROM library_items WHERE scope = 'team' AND scope_id = ?
      AND (private_to IS NULL OR private_to = '${NOBODY}')`,
  )
    .bind(teamId)
    .all<{ id: string }>();
  const items = results.map((r) => r.id);
  await deleteRows(env, items);
  const pictures = await deleteUnplacedRows(
    env,
    teamMediaOwner(teamId),
    Date.now() - NEW_PICTURE_MS,
  );
  for (let i = 0; bucket && i < pictures.length; i += R2_DELETE_MAX) {
    try {
      await bucket.delete(pictures.slice(i, i + R2_DELETE_MAX));
    } catch (error) {
      console.error('[library] R2 delete failed for a deleted team', error);
    }
  }
  return { items: items.length, pictures: pictures.length };
}

// The daily run's step. Never throws.
export async function sweepDeletedTeams(env: Env): Promise<DeletedTeamsOutcome> {
  const key = env.ACCOUNTS_KEY_MEDIA?.trim();
  if (!env.ACCOUNTS || !key) {
    console.info('[library] deleted teams skipped: no ACCOUNTS binding or ACCOUNTS_KEY_MEDIA');
    return { skipped: true };
  }
  const outcome = { skipped: false as const, asked: 0, teams: 0, items: 0, pictures: 0 };
  try {
    const held = await heldTeams(env);
    for (let i = 0; i < held.length; i += DELETED_TEAMS_CHUNK) {
      const ids = held.slice(i, i + DELETED_TEAMS_CHUNK);
      const deleted = await askAccounts(env.ACCOUNTS, key, ids);
      if (!deleted) break;
      outcome.asked += ids.length;
      for (const teamId of deleted) {
        const gone = await deleteTeamLibrary(env, env.MEDIA, teamId);
        // One only its placed pictures keep here: nothing of it went.
        if (gone.items === 0 && gone.pictures === 0) continue;
        outcome.teams += 1;
        outcome.items += gone.items;
        outcome.pictures += gone.pictures;
      }
    }
  } catch (error) {
    console.error('[library] deleted teams failed', error);
  }
  if (outcome.teams > 0) console.info("[library] deleted a team's library", outcome);
  return outcome;
}
