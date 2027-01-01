// list_folders and move_item (liveworkspace/docs/specs/021-mcp/mcp.md "Folders and moving"): the spaces' folders with
// their paths, and an item filed in another one. Both go to an app's own api as the person, which is every kind's alike
// (@liveworkspace/index-app folders-route.ts and move-doors.ts), so no app's tool list carries them.
//
// Within its space an item just moves. To another space who can open it changes, so the first call moves nothing and
// says what the Explorer's Move Folder step says; only the `confirm` it gave, sent back while that still holds, moves it.
import {
  placeAsked,
  placeLabel,
  placeRefused,
  spaceFolders,
  type Place,
} from '@liveworkspace/agent-verbs/places';
import { VerbRefusal } from '@liveworkspace/agent-verbs/define';
import { FOLDER_WORDS, SPACE_WORDS } from '@liveworkspace/agent-verbs/mcp/place-schema';
import { ApiError, type ApiClient } from '@liveworkspace/api-client';
import { TokenRefused } from './app-refusal';
import type { AppId, AppSpec } from './apps';
import { KINDS, parseRef, refOf } from './apps';
import type { ToolResult } from './app-client';
import type { ListedTool } from './catalogue';
import { refusalWords } from './grants';

/** The app's api as the person; absent (the eval, a test's stubs), neither tool runs. */
export type FolderReader = { api?: (spec: AppSpec) => ApiClient };

type FolderContext = FolderReader & {
  allowed: readonly AppSpec[];
  notOffered?: ReadonlySet<AppId>;
};

/** The most folders one list_folders answers; `query` narrows to the rest. */
export const FOLDERS_LISTED_MAX = 300;

export const LIST_FOLDERS_TOOL: ListedTool = {
  name: 'list_folders',
  title: 'List folders',
  description:
    'The folders in each space the person is in, with their paths and ids: what create_item and move_item take ' +
    'as folder and space.',
  inputSchema: {
    type: 'object',
    properties: {
      space: {
        type: 'string',
        description: 'Only this space: a team’s name or id, or "personal" for the person’s own.',
      },
      query: { type: 'string', description: 'Only folders whose path holds each of these words.' },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
};

export const MOVE_ITEM_TOOL: ListedTool = {
  name: 'move_item',
  title: 'Move an item',
  description:
    'Move an item to another folder or space; give at least one. Answers where it now is. Another space changes who ' +
    'can open it, so the first call moves nothing: it answers who gains and who loses access and a confirm value. ' +
    'Tell the person, and once they agree call again with it.',
  inputSchema: {
    type: 'object',
    properties: {
      ref: { type: 'string', description: 'The item’s ref, "<kind>:<id>".' },
      folder: { type: 'string', description: FOLDER_WORDS },
      space: { type: 'string', description: SPACE_WORDS },
      confirm: {
        type: 'string',
        description: 'The confirm value the first call answered, once the person agreed.',
      },
    },
    required: ['ref'],
    additionalProperties: false,
  },
  // To another space it opens the item to people and closes it to others, as a share link does, so a client asks first.
  annotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: false,
  },
};

const answer = (value: Record<string, unknown>): ToolResult => ({
  content: [{ type: 'text', text: JSON.stringify(value) }],
  structuredContent: value,
});
const refused = (text: string): ToolResult => ({
  content: [{ type: 'text', text }],
  isError: true,
});

const NO_API = 'Folders can’t be reached just now. Try again in a moment.';
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

export async function listFolders(
  ctx: FolderContext,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  // The folders are every app's, so any one app this connection may reach lists them all; one that is down is passed over.
  const words = text(args.query).toLowerCase().split(/\s+/).filter(Boolean);
  let failed: Error | null = null;
  for (const spec of ctx.api ? ctx.allowed : []) {
    try {
      const spaces = await spaceFolders(ctx.api!(spec), text(args.space) || undefined);
      const found = spaces.map((s) => ({
        space: s.name,
        spaceId: s.id,
        folders: s.folders.filter((f) => {
          const path = f.path.toLowerCase();
          return words.every((w) => path.includes(w));
        }),
      }));
      const count = found.reduce((n, s) => n + s.folders.length, 0);
      let room = FOLDERS_LISTED_MAX;
      const shown = found.map((s) => {
        const folders = s.folders.slice(0, room);
        room -= folders.length;
        return { ...s, folders };
      });
      return answer({
        count,
        spaces: shown,
        ...(count > FOLDERS_LISTED_MAX
          ? { note: `Only the first ${FOLDERS_LISTED_MAX} are listed: give space or query.` }
          : {}),
      });
    } catch (err) {
      if (err instanceof VerbRefusal) return refused(err.message);
      // The api's own no is an answer about the person; any app would give the same.
      if (err instanceof ApiError && err.status < 500) return refused(moveRefusal(err));
      if (err instanceof TokenRefused) throw err;
      failed = err instanceof Error ? err : new Error(String(err));
    }
  }
  if (failed) throw failed;
  return refused(NO_API);
}

type People = { count: number; names: string[] } | null;
type Plan = {
  id: string;
  name: string;
  from: { teamId: string | null; folderId: string | null };
  changesSpace: boolean;
  gains: People;
  loses: People;
  linked: boolean;
  posted: boolean;
  version: string;
};
type Moved = { folderId?: string | null };

export async function moveItem(
  ctx: FolderContext,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const parsed = parseRef(args.ref);
  if (!parsed)
    return refused(
      `ref must be "<kind>:<id>", the kind one of ${KINDS.join(', ')} (find_items answers refs).`,
    );
  const { spec, id } = parsed;
  if (!ctx.allowed.some((a) => a.app === spec.app))
    return refused(refusalWords(spec, ctx.notOffered));
  const folder = text(args.folder);
  const space = text(args.space);
  if (!folder && !space)
    return refused('Say where it goes: a folder, a space, or both (list_folders lists them).');
  if (!ctx.api) return refused(NO_API);
  const api = ctx.api(spec);
  const path = `/${collectionOf(spec)}/${encodeURIComponent(id)}/move`;
  let place: Place | null = null;
  try {
    place = await placeAsked(api, { folder, space });
    if (!place) return refused('Say where it goes: a folder, a space, or both.');
    const { move } = await api.json<{ move: Plan }>(
      `${path}?team=${encodeURIComponent(place.teamId)}`,
    );
    const at = { ref: refOf(spec, id), name: move.name };
    if (!move.changesSpace && move.from.folderId === place.folderId)
      return answer({ ...at, moved: false, ...whereOf(place), note: 'It was already there.' });
    if (move.changesSpace && text(args.confirm) !== move.version)
      return answer({
        ...at,
        moved: false,
        needsConfirmation: true,
        to: placeLabel(place),
        ...changesOf(move),
        confirm: move.version,
        note:
          (text(args.confirm)
            ? 'What the move would do has changed since it was confirmed. '
            : '') +
          'Nothing has moved. Tell the person what changes, and once they agree call move_item again with this confirm.',
      });
    const done = await api.json<Record<string, Moved | undefined>>(path, {
      method: 'POST',
      // Its space is named only for a confirmed move to another: without it, the index keeps the item where it is.
      body: JSON.stringify({
        folderId: place.folderId,
        ...(move.changesSpace ? { teamId: place.teamId } : {}),
      }),
    });
    // Where the index says it landed: the top, should the folder have gone in between.
    const landed = Object.values(done)[0];
    const atTop = place.folderId !== null && landed?.folderId === null;
    return answer({
      ...at,
      moved: true,
      ...whereOf(atTop ? { ...place, folderId: null, path: null } : place),
    });
  } catch (err) {
    try {
      placeRefused(place, 'Nothing has moved.')(err);
    } catch (worded) {
      if (worded instanceof VerbRefusal) return refused(worded.message);
      if (worded instanceof ApiError && worded.status < 500)
        return refused(`${moveRefusal(worded)} Nothing has moved.`);
      throw worded;
    }
    throw err;
  }
}

const collectionOf = (spec: AppSpec) => `${spec.itemWord}s`;

const whereOf = (place: Place) => ({
  where: placeLabel(place),
  space: place.space,
  folder: place.folderId === null ? null : { id: place.folderId, path: place.path },
});

// What a move to another space changes, as the Explorer's Move Folder step says it (FolderMoveReview).
function changesOf(move: Plan) {
  const unknown = move.gains === null || move.loses === null;
  const warnings = [
    ...(unknown
      ? [
          'Couldn’t check who gains or loses access. Everyone in the new space will be able to open it, and nobody else will without a share link.',
        ]
      : []),
    ...(move.linked ? ['It has a share link. Anyone with it keeps their access.'] : []),
    ...(move.posted
      ? [
          'It has a Community post, which stops showing if the new space’s organisation has turned Community publishing off.',
        ]
      : []),
  ];
  return {
    ...(unknown ? {} : { gainsAccess: peopleOf(move.gains!), losesAccess: peopleOf(move.loses!) }),
    ...(warnings.length ? { warnings } : {}),
  };
}

const peopleOf = ({ count, names }: NonNullable<People>) => {
  const more = count - names.length;
  return {
    count,
    people:
      count === 0
        ? 'Nobody'
        : names.length === 0
          ? `${count} ${count === 1 ? 'person' : 'people'}`
          : `${names.join(', ')}${more > 0 ? ` and ${more} more` : ''}`,
  };
};

// The api's refusals that are about the item, in words.
function moveRefusal(err: ApiError): string {
  switch (err.code) {
    case 'archived':
      return 'It is archived: bring it out of Archived first (its kind’s unarchive tool, by list_app_tools).';
    case 'trashed':
      return 'It is in the Trash: bring it back with restore_item first.';
    case 'not_team_member':
      return 'Only people who have joined that space can do this.';
  }
  if (err.status === 404)
    return 'No such item, or it is not shared with this person. find_items lists theirs.';
  if (err.status === 403)
    return 'This person can’t move it: only people in the space it is in can, not someone it was shared with by link.';
  if (err.status === 429) return 'Too many calls in the last minute. Wait about a minute.';
  return `The api refused it (${err.code ?? err.status}).`;
}
