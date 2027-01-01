// Asking accounts about people's own spaces as they are now (liveworkspace/docs/specs/003-accounts/blueprints/
// ending-a-space.md): made for whoever files are due to, and where a new file goes when nothing says where.

import { accountsFetch, deadlineSignal } from '@liveworkspace/auth-client';
import { NAMES_PER_CALL, TIMEOUT_MS } from './accounts-access';
import { isId } from './codec';
import { accountsUrl, type Env } from './env';

type Answer = Record<string, unknown>;

/** Null when it can't say; `none` from an accounts that has no such door yet, so nobody is without a space. */
async function ask(env: Env, door: string, body: object): Promise<Answer | null | 'none'> {
  const key = env.MERGE_KEY?.trim();
  if (!key) return null;
  try {
    const res = await accountsFetch(env.ACCOUNTS)(`${accountsUrl(env)}/api/account/index/${door}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: deadlineSignal(TIMEOUT_MS),
    });
    if (!res.ok) {
      await res.body?.cancel();
      return res.status === 404 ? 'none' : null;
    }
    const answer: unknown = await res.json();
    return typeof answer === 'object' && answer !== null ? (answer as Answer) : null;
  } catch {
    return null;
  }
}

/** Before files go home to `ids`: each has a space of their own, made now where they had none, and it is the one kept here,
 *  so nothing lands in one they are out of. False when accounts can't say, and nothing may go to them yet. */
export async function readyOwnSpaces(env: Env, ids: readonly string[]): Promise<boolean> {
  for (let i = 0; i < ids.length; i += NAMES_PER_CALL) {
    const answer = await ask(env, 'own-spaces', { ids: ids.slice(i, i + NAMES_PER_CALL) });
    if (answer === 'none') return true;
    if (!Array.isArray(answer?.people)) return false;
    const people = (answer.people as { personId?: unknown; spaceId?: unknown }[]).filter(
      (p) => isId(p?.personId) && isId(p.spaceId),
    );
    // Only of someone converted here: what the rest have is still in the old form, and is found by it.
    const theirs = `(SELECT json_extract(j.value, '$.spaceId') FROM json_each(?1) j
      WHERE json_extract(j.value, '$.personId') = own_spaces.person_id)`;
    await env.INDEX_DB.prepare(
      `UPDATE own_spaces SET space_id = ${theirs}
        WHERE person_id IN (SELECT json_extract(value, '$.personId') FROM json_each(?1)) AND space_id <> ${theirs}`,
    )
      .bind(JSON.stringify(people))
      .run();
  }
  return true;
}

/** Tells accounts that nothing of these spaces' endings is left to do here, so none is asked for again. False when it
 *  can't take it. */
export const spacesEnded = async (env: Env, ids: readonly string[]): Promise<boolean> =>
  (await ask(env, 'spaces-ended', { ids })) !== null;

/** Where a new file of someone's goes: `spaceId` null for their own, which is `own` (null: they have none). */
export type NewFileSpace = { spaceId: string | null; ask: boolean; own: string | null };

/** As accounts has it now, or null when it can't say. */
export async function newFileSpace(env: Env, personId: string): Promise<NewFileSpace | null> {
  const answer = await ask(env, 'new-file-space', { userId: personId });
  if (answer === null || answer === 'none') return null;
  const { spaceId, own } = answer;
  if ((spaceId !== null && !isId(spaceId)) || (own !== null && !isId(own))) return null;
  return { spaceId, own, ask: answer.ask === true };
}
