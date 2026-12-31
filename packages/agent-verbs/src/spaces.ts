// A space named by the person asking (a CLI flag, an MCP argument): a team they are in by its id or its name, case
// ignored, or `personal` for their own My Work (docs/specs/015-api/cli.md "Commands"). Shared by the Archived verbs and
// the archived search, so both read a name the same way.

import type { ApiClient } from '@liveworkspace/api-client';
import { VerbRefusal } from './define';

export type NamedSpace = { id: string; name: string };

/** What `team` takes for the person's own My Work, here and on every list. */
export const PERSONAL = 'personal';

/** Whether `ref` names the person's own My Work. */
export const isPersonal = (ref: string): boolean =>
  [PERSONAL, 'my work'].includes(ref.trim().toLowerCase());

// The id of a space made for a person (liveworkspace/docs/specs/003-accounts/own-space.md).
const MADE_FOR_SOMEONE = /^my_user_[A-Za-z0-9]+$/;

/** The space `ref` names: `{id: 'personal', name: 'My Work'}` or a joined team. A team called "Personal" is reached by
 *  its id. Two teams of one name are listed with their ids, never picked between. `hint` is the command to try next. */
export async function spaceNamed(api: ApiClient, ref: string, hint: string): Promise<NamedSpace> {
  if (isPersonal(ref)) return { id: PERSONAL, name: 'My Work' };
  // Read here, not from the libraries: those leave the teams out when their list cannot be read, and a failed read
  // must never say the caller is in no such team.
  const { teams: joined } = await api.json<{ teams: NamedSpace[] }>('/teams');
  const byId = joined.filter((t) => t.id === ref);
  const teams = byId.length
    ? byId
    : joined.filter((t) => t.name.toLowerCase() === ref.trim().toLowerCase());
  // Two teams of one name: never a guess at whose library a file goes to.
  if (teams.length > 1)
    throw new VerbRefusal({
      status: 404,
      code: 'ambiguous',
      message: `you are in ${teams.length} teams called "${ref}": name one by its id`,
      lines: teams.map((t) => `${t.id}  ${JSON.stringify(t.name)}`),
      hint,
    });
  // The teams list leaves the person's own space out, so an id in its shape that isn't there is theirs, by the name
  // others know it by. The api refuses anyone else's.
  if (teams.length === 0 && MADE_FOR_SOMEONE.test(ref)) return { id: ref, name: 'My Work' };
  const team = teams[0];
  if (!team)
    throw new VerbRefusal({
      status: 404,
      code: 'not_found',
      message: `you are in no team "${ref}"`,
      lines: joined.map((t) => `${t.id}  ${JSON.stringify(t.name)}`),
      hint,
    });
  return team;
}
