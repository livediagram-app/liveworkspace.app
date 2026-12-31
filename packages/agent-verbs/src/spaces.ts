// The person's spaces, and one of them named by the person asking (a CLI flag, an MCP argument): a team they are in by
// its id or its name, case ignored, or their own by `personal`, My Work, its name or its id
// (liveworkspace/docs/specs/021-mcp/mcp.md "A person's own space, by its name"). Shared by the Archived verbs and the
// archived search, so both read a name the same way, and by everything that says where something of theirs is.

import type { ApiClient } from '@liveworkspace/api-client';
import { VerbRefusal } from './define';

export type NamedSpace = { id: string; name: string };

/** What `team` takes for the person's own space, here and on every list. */
export const PERSONAL = 'personal';

/** What the person's own space is called while it has no name to say: a guest's, one not converted, one unread. */
export const MY_WORK = 'My Work';

/** Whether `ref` is a word for the person's own space, whatever its name. */
export const isPersonal = (ref: string): boolean =>
  [PERSONAL, 'my work'].includes(ref.trim().toLowerCase());

// A name as it is compared: case ignored, and a typed ' for the ’ in "Ada’s Space".
const fold = (name: string) => name.trim().toLowerCase().replaceAll('’', "'");

/** Whether `ref` means the person's own space: a word for it, its name or its id. */
export const isOwn = (ref: string, own: NamedSpace | null): boolean =>
  isPersonal(ref) || (own !== null && (ref === own.id || fold(ref) === fold(own.name)));

/** The name an answer gives the person's own space, or My Work when it gives none. */
export const ownNameIn = (answer: { own?: { name?: string } | null }): string =>
  answer.own?.name?.trim() || MY_WORK;

// The id of a space made for a person (liveworkspace/docs/specs/003-accounts/own-space.md).
const MADE_FOR_SOMEONE = /^my_user_[A-Za-z0-9]+$/;

type Reader = Pick<ApiClient, 'json'>;

// Each api client's own space as it last read it, so a verb that has listed the teams never asks again for the name.
const ownRead = new WeakMap<Reader, NamedSpace | null>();

/** The person's own space (null: not converted, or an api that doesn't say) and the others they are in, which never
 *  hold it. */
export async function readSpaces(
  api: Reader,
): Promise<{ own: NamedSpace | null; joined: NamedSpace[] }> {
  ownRead.set(api, null);
  const answer = await api.json<{ teams?: NamedSpace[]; own?: NamedSpace | null }>('/teams');
  const own = answer.own ? { id: answer.own.id, name: ownNameIn(answer) } : null;
  ownRead.set(api, own);
  return { own, joined: (answer.teams ?? []).filter((t) => t.id !== own?.id) };
}

/** The person's own space, as this client last read it or read now; null when it has no name or can't be read. */
export async function ownSpace(api: Reader): Promise<NamedSpace | null> {
  const read = ownRead.get(api);
  if (read !== undefined) return read;
  // Only a name is wanted: a failed read never fails what was asked.
  return readSpaces(api).then(
    ({ own }) => own,
    () => null,
  );
}

/** What to call the person's own space. */
export const ownSpaceName = async (api: Reader): Promise<string> =>
  (await ownSpace(api))?.name ?? MY_WORK;

/** The space `ref` names: the person's own as `{id: 'personal', name}`, or a joined team. A team called "Personal" is
 *  reached by its id. Two spaces of one name, their own among them, are listed with their ids, never picked between.
 *  `hint` is the command to try next. */
export async function spaceNamed(api: Reader, ref: string, hint: string): Promise<NamedSpace> {
  if (isPersonal(ref)) return { id: PERSONAL, name: await ownSpaceName(api) };
  // Read here, not from the libraries: those leave the teams out when their list cannot be read, and a failed read
  // must never say the caller is in no such team.
  const { own, joined } = await readSpaces(api);
  const spaces = own ? [own, ...joined] : joined;
  const byId = spaces.filter((t) => t.id === ref);
  const teams = byId.length ? byId : spaces.filter((t) => fold(t.name) === fold(ref));
  // Two teams of one name: never a guess at whose library a file goes to.
  if (teams.length > 1)
    throw new VerbRefusal({
      status: 404,
      code: 'ambiguous',
      message: `you are in ${teams.length} teams called "${ref}": name one by its id`,
      lines: teams.map((t) => `${t.id}  ${JSON.stringify(t.name)}`),
      hint,
    });
  // An api that names no own space leaves it out of the teams, so an id in its shape that isn't there is theirs, by the
  // name others know it by. The api refuses anyone else's. Once it is named, such an id is somebody else's.
  if (teams.length === 0 && own === null && MADE_FOR_SOMEONE.test(ref))
    return { id: ref, name: MY_WORK };
  const team = teams[0];
  if (!team)
    throw new VerbRefusal({
      status: 404,
      code: 'not_found',
      message: `you are in no team "${ref}"`,
      lines: joined.map((t) => `${t.id}  ${JSON.stringify(t.name)}`),
      hint,
    });
  return team === own ? { id: PERSONAL, name: own.name } : team;
}
