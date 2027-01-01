// Where someone asks for a thing to go: a folder, a space, or both, each by id or in words ("the Finance folder of my
// work"), as the MCP's create tools, list_folders and move_item take them (liveworkspace/docs/specs/021-mcp/mcp.md
// "Folders and moving"). A name that several folders have is never guessed at: they are listed to choose from. Only the
// spaces the person is in are looked through, and what may be put in one stays the index's to decide.

import {
  ApiError,
  READ_ONLY_TOKEN_CODE,
  READ_ONLY_TOKEN_WORDS,
  type ApiClient,
} from '@liveworkspace/api-client';
import { VerbRefusal } from './define';
import { folderChoices, matchFolders, type FolderChoice, type FolderNode } from './folders';
import { MY_WORK, PERSONAL, readSpaces, spaceNamed, type NamedSpace } from './spaces';

type Reader = Pick<ApiClient, 'json'>;

/** A place as it is asked for; an empty string is the same as none. */
export type PlaceAsked = { folder?: string | undefined; space?: string | undefined };

/** A place found: `teamId` is `personal` for the person's own space, as every api takes it. */
export type Place = {
  folderId: string | null;
  // The folder's path in its space; null for the top.
  path: string | null;
  teamId: string;
  space: string;
};

/** One space and its folders as paths, depth first. */
export type SpaceFolders = { id: string; name: string; folders: { id: string; path: string }[] };

// The most folders a refusal lists.
const LISTED_MAX = 10;

type ListedFolder = FolderNode & { teamId?: string | null };

const clean = (text: string | undefined) => text?.trim() || undefined;

/** "“Clients/Acme” in Ada’s Space", or the space alone for its top. */
export const placeWords = (place: Pick<Place, 'path' | 'space'>): string =>
  place.path === null ? place.space : `“${place.path}” in ${place.space}`;

/** A place as an answer's `folder` names it: "Clients/Acme in Ada’s Space", or the space alone for its top. */
export const placeLabel = (place: Pick<Place, 'path' | 'space'>): string =>
  place.path === null ? place.space : `${place.path} in ${place.space}`;

const refusal = (code: string, message: string, status = 404) =>
  new VerbRefusal({ status, code, message, hint: 'list_folders' });

const ownOf = (own: NamedSpace | null): NamedSpace => ({
  id: PERSONAL,
  name: own?.name ?? MY_WORK,
});

// A space by its name or id. The refusals list the ids in the message, since an MCP answers the message alone.
async function spaceAsked(api: Reader, space: string): Promise<NamedSpace> {
  try {
    return await spaceNamed(api, space, 'list_folders');
  } catch (err) {
    if (!(err instanceof VerbRefusal)) throw err;
    throw refusal(
      err.code,
      err.code === 'ambiguous'
        ? `You are in several spaces called "${space}". Ask which one, then name it by its id: ${err.lines.join('; ')}.`
        : `You are in no space called "${space}".${err.lines.length ? ` Yours: "personal"; ${err.lines.join('; ')}.` : ' Yours: "personal".'}`,
    );
  }
}

async function foldersOf(api: Reader, team: string): Promise<ListedFolder[]> {
  const { folders } = await api.json<{ folders?: ListedFolder[] }>(
    `/folders?team=${encodeURIComponent(team)}`,
  );
  return folders ?? [];
}

// Every space the person is in, their own first, with its folders. Two requests, or one and the spaces' names.
async function everySpace(api: Reader) {
  const [{ own, joined }, folders] = await Promise.all([readSpaces(api), foldersOf(api, 'all')]);
  const teams = [...joined].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return [ownOf(own), ...teams].map((space) => ({
    space,
    folders: folders.filter((f) =>
      space.id === PERSONAL
        ? (f.teamId ?? null) === null || f.teamId === own?.id
        : f.teamId === space.id,
    ),
  }));
}

const choicesIn = (space: NamedSpace, folders: readonly FolderNode[]): FolderChoice[] =>
  folderChoices({ personal: { folders }, teams: [] }).map((c) => ({
    ...c,
    library: space.name,
    teamId: space.id,
  }));

/** The folders of one space, or of every space the person is in. */
export async function spaceFolders(api: Reader, space?: string): Promise<SpaceFolders[]> {
  const named = clean(space);
  const read = named ? await oneSpace(api, named) : await everySpace(api);
  return read.map(({ space: s, folders }) => ({
    id: s.id,
    name: s.name,
    folders: choicesIn(s, folders).map(({ id, path }) => ({ id, path })),
  }));
}

async function oneSpace(api: Reader, named: string) {
  const space = await spaceAsked(api, named);
  return [{ space, folders: await foldersOf(api, space.id) }];
}

const listed = (choices: readonly FolderChoice[]): string => {
  const shown = choices.slice(0, LISTED_MAX).map((c) => `“${c.path}” in ${c.library} (${c.id})`);
  const more = choices.length - shown.length;
  return `${shown.join('; ')}${more > 0 ? `; and ${more} more` : ''}`;
};

/** The place asked for, or null when neither a folder nor a space is named: the caller then does as it always did. */
export async function placeAsked(api: Reader, asked: PlaceAsked): Promise<Place | null> {
  const folder = clean(asked.folder);
  const named = clean(asked.space);
  if (!folder) {
    if (!named) return null;
    const space = await spaceAsked(api, named);
    return { folderId: null, path: null, teamId: space.id, space: space.name };
  }
  const spaces = named ? await oneSpace(api, named) : await everySpace(api);
  const choices = spaces.flatMap(({ space, folders }) => choicesIn(space, folders));
  const matches = matchFolders(choices, folder);
  if (matches.length === 1) {
    const [found] = matches as [FolderChoice];
    return { folderId: found.id, path: found.path, teamId: found.teamId!, space: found.library };
  }
  if (matches.length > 1)
    throw refusal(
      'ambiguous',
      `"${folder}" is ${matches.length} folders. Ask which one, then name it by its id or whole path: ${listed(matches)}.`,
    );
  if (named) {
    // In another space: said, never used, since the two together are what was asked.
    const elsewhere = matchFolders(
      (await everySpace(api)).flatMap(({ space, folders }) => choicesIn(space, folders)),
      folder,
    );
    const where = spaces[0]!.space.name;
    throw refusal(
      'not_found',
      elsewhere.length
        ? `There is no folder "${folder}" in ${where}. There is ${listed(elsewhere)}: name that space instead if it is the one meant.`
        : `There is no folder "${folder}" in ${where}, or any other space you are in.${nearest(choices, folder)}`,
    );
  }
  throw refusal(
    'not_found',
    `There is no folder "${folder}" in any space you are in.${nearest(choices, folder)}`,
  );
}

function nearest(choices: readonly FolderChoice[], folder: string): string {
  const lower = folder.toLowerCase();
  const near = choices.filter((c) => c.path.toLowerCase().includes(lower)).slice(0, 5);
  return near.length ? ` The nearest: ${listed(near)}.` : '';
}

/** What an api's create takes to file something in `place`; nothing for no place, so a default folder still answers. */
export const placeBody = (place: Place | null): { folderId?: string | null; teamId?: string } =>
  place ? { folderId: place.folderId, teamId: place.teamId } : {};

/** A refusal to put something in `place`, naming it; any other error as it is. `nothing` says what did not happen. */
export function placeRefused(place: Place | null, nothing: string) {
  return (err: unknown): never => {
    if (!place || !(err instanceof ApiError) || err.status >= 500) throw err;
    if (err.code === READ_ONLY_TOKEN_CODE)
      // The words start mid-sentence for the CLI and api-refusal's prefix; here they follow a full stop.
      throw refusal(
        READ_ONLY_TOKEN_CODE,
        `${nothing} ${READ_ONLY_TOKEN_WORDS.replace(/^./, (c) => c.toUpperCase())}`,
        403,
      );
    if (err.code === 'not_team_member')
      throw refusal(
        'not_team_member',
        `You can’t add to ${placeWords(place)}: only people who have joined that space can. ${nothing}`,
        403,
      );
    if (err.code === 'folder_not_found')
      throw refusal(
        'folder_not_found',
        `The folder ${placeWords(place)} is gone, or was moved to another space. ${nothing}`,
      );
    throw err;
  };
}
