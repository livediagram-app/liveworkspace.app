// The Community in shared spaces (liveworkspace/docs/specs/007-community/community.md "Who may publish, edit and
// remove"): what accounts says of a team now (who is in it, who runs it, whether its organisation has Community
// publishing off), whether a team's public link opens, and where an item and a person stand, for the item's app to
// decide by. Everything here fails closed: a team accounts can't speak for publishes nothing and opens nothing.

import { accountsFetch, deadlineSignal } from '@liveworkspace/auth-client';
import type { CommunityStanding } from '@liveworkspace/index-client';
import { loadItem } from './access';
import { TIMEOUT_MS } from './accounts-access';
import type { RouteContext } from './context';
import { accountsUrl, type Env } from './env';
import { fail, json } from './http';
import { isArchived } from './archive';
import { isInOwnSpace, spaceIdOf } from './my-work';
import { isOwnSpace } from './own-spaces';
import type { ItemRow } from './rows';

export type CommunitySpace = {
  id: string;
  name: string;
  organisation: string | null;
  organisationName: string | null;
  off: boolean;
  joined: boolean;
  admin: boolean;
};

const textOrNull = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** The spaces of `teamIds` as accounts has them now, with where `personId` stands in each; one it does not know is
 *  absent. Null when accounts can't say. */
export async function communitySpacesNow(
  env: Env,
  teamIds: readonly string[],
  personId?: string,
): Promise<ReadonlyMap<string, CommunitySpace> | null> {
  if (teamIds.length === 0) return new Map();
  const key = env.MERGE_KEY?.trim();
  if (!key) return null;
  try {
    // Over the ACCOUNTS binding (a fetch to accounts' public route can stall), the public route without one.
    const res = await accountsFetch(env.ACCOUNTS)(
      `${accountsUrl(env)}/api/account/index/community-spaces`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamIds, ...(personId ? { userId: personId } : {}) }),
        signal: deadlineSignal(TIMEOUT_MS),
      },
    );
    if (!res.ok) return null;
    const { spaces } = (await res.json()) as { spaces?: unknown };
    if (!Array.isArray(spaces)) return null;
    return new Map(
      (spaces as Partial<CommunitySpace>[]).flatMap((s): [string, CommunitySpace][] =>
        // Whether publishing is off is never guessed: a space without the answer is one accounts can't speak for.
        typeof s?.id === 'string' && typeof s.off === 'boolean'
          ? [
              [
                s.id,
                {
                  id: s.id,
                  name: textOrNull(s.name) ?? '',
                  organisation: textOrNull(s.organisation),
                  organisationName: textOrNull(s.organisationName),
                  off: s.off,
                  joined: s.joined === true,
                  admin: s.admin === true,
                },
              ],
            ]
          : [],
      ),
    );
  } catch {
    return null;
  }
}

/** Whether a public link (a Community post's) of this item opens at all: always outside a team, and in one while
 *  accounts says its organisation lets it publish. Asked as the link is opened, so the switch closes it at once. */
export async function publicLinkOpens(env: Env, row: Pick<ItemRow, 'team_id'>): Promise<boolean> {
  if (row.team_id === null) return true;
  const space = (await communitySpacesNow(env, [row.team_id]))?.get(row.team_id);
  // While accounts can't say: open in someone's own space, which is in no organisation that could close it.
  return space ? !space.off : isOwnSpace(env, row.team_id);
}

/** `GET /items/:id/community`: where the item and the caller stand, for its owner and its space's members alone. */
export async function handleItemCommunity(ctx: RouteContext, id: string): Promise<Response> {
  const { env, caller } = ctx;
  const loaded = await loadItem(env, id, caller, 'edit', { manage: true });
  if (loaded instanceof Response) return loaded;
  const { row } = loaded;
  const person = caller.person;
  if (!person) return fail(403, 'forbidden');
  const putAway = row.trashed_at !== null || isArchived(row);
  // Their own My Work is theirs, in no organisation: nobody to ask.
  if (isInOwnSpace(row, person)) {
    return json({
      joined: true,
      admin: true,
      space: 'mine',
      spaceName: null,
      organisation: null,
      organisationName: null,
      publishing: true,
      putAway,
    } satisfies CommunityStanding);
  }
  const spaceId = spaceIdOf(row);
  const space = spaceId
    ? (await communitySpacesNow(env, [spaceId], person.id))?.get(spaceId)
    : undefined;
  if (!space) return fail(503, 'accounts_unavailable');
  return json({
    joined: space.joined,
    admin: space.admin,
    space: row.team_id === null ? 'my_work' : 'team',
    spaceName: space.name || null,
    organisation: space.organisation,
    organisationName: space.organisationName,
    publishing: !space.off,
    putAway,
  } satisfies CommunityStanding);
}
