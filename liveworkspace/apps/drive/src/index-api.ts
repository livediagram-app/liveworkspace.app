// The index as the mirror reaches it (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The index"), through the INDEX
// binding: acting as one person on their personal items and folders (INDEX_KEY_DRIVE, X-Index-App: drive,
// X-Index-Person), and the person's drive_mirrored flag; or, for a team's mirror ("A team's mirror"), reading one
// team's items and folders as the admin who connected it (X-Index-Drive-Team), the team's flag with its audit rows,
// and whether a person runs the team now. An inbound change goes through the index's ordinary routes,
// so authorisation, the Timeline, the Explorer and open rooms behave as if the person had done it in an app.

import {
  DRIVE_LIST_PAGES_MAX,
  isAppName,
  type MirrorFolder,
  type MirrorItem,
  type MirrorTrashed,
} from '@liveworkspace/drive';
import {
  createIndexClient,
  INDEX_API_PATH,
  INDEX_APP_HEADER,
  INDEX_DRIVE_TEAM_HEADER,
  INDEX_PERSON_HEADER,
  IndexError,
  LIST_LIMIT_MAX,
  type Folder,
  type Item,
  type Page,
} from '@liveworkspace/index-client';
import { setting, type Env } from './env';
import { meteredFetch, type Charge } from './mirror/meter';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';

/** The person's own work, as one pass reads it. */
export type Picture = { items: MirrorItem[]; folders: MirrorFolder[]; trash: MirrorTrashed[] };

/** The three lists a picture is read from, page by page. */
export type PictureList = keyof Picture;
export const PICTURE_LISTS: readonly PictureList[] = ['items', 'folders', 'trash'];

/** One page of one list: its rows (in a picture whose other lists are empty), and the cursor of the next, or null. */
export type PicturePage = { picture: Picture; nextCursor: string | null };

export interface PersonIndex {
  // The whole picture. Through the mirror's runtime (mirror/picture.ts), `full: false` may read only what changed.
  picture(options?: { full?: boolean }): Promise<Picture>;
  // The live items changed at or after `since` (epoch ms), with every folder and the whole Trash.
  changedSince(since: number): Promise<Picture>;
  // One page of a list, from its first (`cursor` null) or from where the last page left off: a whole read that spans
  // passes (mirror/picture.ts) goes on from the cursor it kept. Keyset-paged, so a move or a delete shifts nothing.
  picturePage(list: PictureList, cursor: string | null): Promise<PicturePage>;
  // One item as the picture holds it (live, personal, unshared, of a mirrored app), else null.
  readItem(id: string): Promise<MirrorItem | null>;
  renameItem(id: string, name: string): Promise<void>;
  moveItem(id: string, folderId: string | null): Promise<void>;
  trashItem(id: string): Promise<void>;
  restoreItem(id: string): Promise<void>;
  purgeItem(id: string): Promise<void>;
  createFolder(id: string, name: string, parentId: string | null): Promise<void>;
  renameFolder(id: string, name: string): Promise<void>;
  moveFolder(id: string, parentId: string | null): Promise<void>;
  deleteFolder(id: string): Promise<void>;
  // Whether the person reaches this item as their own, live (Open with): its app, or null.
  ownItem(id: string): Promise<{ app: string } | null>;
}

/** Whether a person runs a team now, and whether the team's tier has its mirror (drive.md "Pro"): null where the index couldn't say. */
export type TeamStanding = { admin: boolean | null; included: boolean | null };

/** The standing, with the person's name now. */
export type TeamAccess = TeamStanding & { name: string | null };

/** A change to a team's mirror, for its audit row: who, and the folder's name (and before a rename). */
export type TeamDriveAudit = { actorId: string; folderName: string; from?: string };

export interface IndexApi {
  // Each request charged to `meter`, when given (a pass's subrequest budget).
  forPerson(personId: string, meter?: Charge): PersonIndex;
  // A team's work, read as the admin who connected its mirror: the picture's reads; the writes answer 404.
  forTeam(teamId: string, adminId: string, meter?: Charge): PersonIndex;
  // Whether the person runs the team now (accounts' answer through the index) and whether the team's tier has the
  // mirror, each null when it can't say: a pass's gate.
  teamStanding(teamId: string, personId: string, meter?: Charge): Promise<TeamStanding>;
  // The same, with their name now (null when accounts doesn't know it): the team routes' check.
  teamAccess(teamId: string, personId: string): Promise<TeamAccess>;
  // The team's flag set (connected), noted (folder renamed) or cleared (disconnected), each with its audit row.
  setTeamMirrored(
    teamId: string,
    change: 'connected' | 'renamed' | 'disconnected',
    audit: TeamDriveAudit,
  ): Promise<void>;
  setMirrored(personId: string, mirrored: boolean): Promise<void>;
  // Whether My Work's tier has Google Drive sync (drive.md "Pro"), null when the index can't say: a person's pass and
  // connect ask it.
  personIncluded(personId: string, meter?: Charge): Promise<boolean | null>;
  // Null when the index couldn't say.
  isMirrored(personId: string): Promise<boolean | null>;
}

// The name the service goes by when it acts for a person (the index's DRIVE_DELEGATE).
const DRIVE_DELEGATE = 'drive';
// A service binding never looks the host up.
const BOUND_BASE = `https://index${INDEX_API_PATH}`;

/** Every page of an index list, or a throw when there are more than a pass may read: the mirror takes an item or
 *  folder missing from a list as gone, so a list cut short must stop the pass rather than bin files. */
async function everyPage<T, K extends string>(
  read: (cursor: string | undefined) => Promise<Page<T, K>>,
  key: K,
): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < DRIVE_LIST_PAGES_MAX; page++) {
    const answer = await read(cursor);
    out.push(...(answer[key] as T[]));
    if (!answer.nextCursor) return out;
    cursor = answer.nextCursor;
  }
  throw new Error('drive: picture too large to read in one pass');
}

// The items the mirror writes files for: the person's own (or the team's, for a team's mirror: `team`), live and
// unshared, of every registered app (held livehuddle included).
function mirrorItems(items: readonly Item[], team: string | null = null): MirrorItem[] {
  return items.flatMap((i) =>
    i.teamId === team && i.trashedAt === null && i.sharedVia === null && isAppName(i.app)
      ? [
          {
            id: i.id,
            app: i.app,
            name: i.title,
            folderId: i.folderId,
            updatedAt: i.updatedAt,
            createdAt: i.createdAt,
          },
        ]
      : [],
  );
}

// The person's own folders, or the team's.
function mirrorFolders(folders: readonly Folder[], team: string | null = null): MirrorFolder[] {
  return folders
    .filter((f) => f.teamId === team)
    .map((f) => ({ id: f.id, name: f.name, parentId: f.parentId, updatedAt: f.updatedAt }));
}

// The person's own items in the Trash, or the team's, of every registered app.
function mirrorTrash(items: readonly Item[], team: string | null = null): MirrorTrashed[] {
  return items.flatMap((i) =>
    i.teamId === team && i.trashedAt !== null && isAppName(i.app)
      ? [{ id: i.id, app: i.app, name: i.title, trashedAt: i.trashedAt ?? 0 }]
      : [],
  );
}

export function createIndexApi(env: Env): IndexApi {
  const key = setting(env.INDEX_KEY_DRIVE) ?? '';
  const binding = env.INDEX;
  const base = binding ? BOUND_BASE : withoutTrailingSlashes(setting(env.INDEX_URL) ?? BOUND_BASE);
  const doFetch: typeof fetch = binding
    ? (input, init) => binding.fetch(input instanceof URL ? input.toString() : input, init)
    : (input, init) => fetch(input, init);

  async function flag(
    personId: string,
    method: 'GET' | 'PUT' | 'DELETE',
    meter?: Charge,
  ): Promise<Response> {
    return (meter ? meteredFetch(doFetch, meter) : doFetch)(
      `${base}/app/people/${encodeURIComponent(personId)}/drive`,
      {
        method,
        headers: { Authorization: `Bearer ${key}` },
      },
    );
  }

  // One yes or no of the person's flag answer, null when the index can't say.
  async function readFlag(
    personId: string,
    field: 'mirrored' | 'included',
    meter?: Charge,
  ): Promise<boolean | null> {
    try {
      const res = await flag(personId, 'GET', meter);
      if (!res.ok) {
        await res.body?.cancel();
        return null;
      }
      const value = ((await res.json()) as Record<string, unknown>)[field];
      return typeof value === 'boolean' ? value : null;
    } catch {
      return null;
    }
  }

  // The index acting as the person, or as the admin who connected a team's mirror (`team`).
  function scoped(personId: string, team: string | null, meter?: Charge): PersonIndex {
    const client = createIndexClient({
      baseUrl: base,
      getToken: () => key,
      headers: {
        [INDEX_APP_HEADER]: DRIVE_DELEGATE,
        [INDEX_PERSON_HEADER]: personId,
        ...(team ? { [INDEX_DRIVE_TEAM_HEADER]: team } : {}),
      },
      fetch: meter ? meteredFetch(doFetch, meter) : doFetch,
    });
    const scope = team ?? 'personal';
    // One page of each list as the index answers it.
    const pageOf = {
      items: (cursor: string | undefined, since?: number) =>
        client.listItems({
          team: scope,
          limit: LIST_LIMIT_MAX,
          ...(since !== undefined ? { since } : {}),
          ...(cursor ? { cursor } : {}),
        }),
      folders: (cursor: string | undefined) =>
        client.listFolders({
          team: scope,
          limit: LIST_LIMIT_MAX,
          ...(cursor ? { cursor } : {}),
        }),
      trash: (cursor: string | undefined) =>
        client.listTrash({
          team: scope,
          limit: LIST_LIMIT_MAX,
          ...(cursor ? { cursor } : {}),
        }),
    };
    // Every folder and the whole Trash, with every live item or those changed at or after `since`.
    async function read(since?: number): Promise<Picture> {
      const [items, folders, trash] = await Promise.all([
        everyPage((cursor) => pageOf.items(cursor, since), 'items'),
        everyPage(pageOf.folders, 'folders'),
        everyPage(pageOf.trash, 'items'),
      ]);
      return {
        items: mirrorItems(items, team),
        folders: mirrorFolders(folders, team),
        trash: mirrorTrash(trash, team),
      };
    }
    return {
      picture: () => read(),
      changedSince: (since) => read(since),
      async picturePage(list, cursor) {
        const at = cursor ?? undefined;
        const picture: Picture = { items: [], folders: [], trash: [] };
        let nextCursor: string | null;
        if (list === 'items') {
          const page = await pageOf.items(at);
          picture.items = mirrorItems(page.items, team);
          nextCursor = page.nextCursor;
        } else if (list === 'folders') {
          const page = await pageOf.folders(at);
          picture.folders = mirrorFolders(page.folders, team);
          nextCursor = page.nextCursor;
        } else {
          const page = await pageOf.trash(at);
          picture.trash = mirrorTrash(page.items, team);
          nextCursor = page.nextCursor;
        }
        return { picture, nextCursor: nextCursor || null };
      },
      async readItem(id) {
        try {
          const { item } = await client.getItem(id);
          return mirrorItems([item], team)[0] ?? null;
        } catch (err) {
          // Gone, or no longer theirs (moved into a team): not in the picture.
          if (err instanceof IndexError && (err.status === 404 || err.status === 403)) return null;
          throw err;
        }
      },
      renameItem: async (id, name) => void (await client.updateItem(id, { title: name })),
      moveItem: async (id, folderId) => void (await client.updateItem(id, { folderId })),
      trashItem: async (id) => void (await client.deleteItem(id)),
      restoreItem: async (id) => void (await client.restoreItem(id)),
      purgeItem: async (id) => void (await client.deleteItem(id, { permanent: true })),
      createFolder: async (id, name, parentId) =>
        void (await client.createFolder({ id, name, parentId, teamId: null })),
      renameFolder: async (id, name) => void (await client.updateFolder(id, { name })),
      moveFolder: async (id, parentId) => void (await client.updateFolder(id, { parentId })),
      deleteFolder: (id) => client.deleteFolder(id),
      async ownItem(id) {
        try {
          const { item } = await client.getItem(id);
          return item.trashedAt === null && item.teamId === team ? { app: item.app } : null;
        } catch (err) {
          // Not theirs (a team's, someone else's) or gone: answered as missing.
          if (err instanceof IndexError && (err.status === 404 || err.status === 403)) return null;
          throw err;
        }
      },
    };
  }

  // /app/teams/:id/drive: the team's flag and its audit rows, and who runs the team now.
  const teamFlagUrl = (teamId: string) => `${base}/app/teams/${encodeURIComponent(teamId)}/drive`;
  const TEAM_FLAG_METHOD = { connected: 'PUT', renamed: 'PATCH', disconnected: 'DELETE' } as const;

  async function teamAccessOf(
    teamId: string,
    personId: string,
    named: boolean,
    meter?: Charge,
  ): Promise<TeamAccess> {
    const read = meter ? meteredFetch(doFetch, meter) : doFetch;
    const unknown: TeamAccess = { admin: null, included: null, name: null };
    try {
      const query = `?person=${encodeURIComponent(personId)}${named ? '&name=1' : ''}`;
      const res = await read(`${teamFlagUrl(teamId)}${query}`, {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) {
        await res.body?.cancel();
        return unknown;
      }
      const body = (await res.json()) as { admin?: unknown; included?: unknown; name?: unknown };
      return {
        admin: typeof body.admin === 'boolean' ? body.admin : null,
        included: typeof body.included === 'boolean' ? body.included : null,
        name: typeof body.name === 'string' ? body.name : null,
      };
    } catch {
      return unknown;
    }
  }

  return {
    forPerson: (personId, meter) => scoped(personId, null, meter),
    forTeam: (teamId, adminId, meter) => scoped(adminId, teamId, meter),

    async teamStanding(teamId, personId, meter) {
      const { admin, included } = await teamAccessOf(teamId, personId, false, meter);
      return { admin, included };
    },

    teamAccess: (teamId, personId) => teamAccessOf(teamId, personId, true),

    async setTeamMirrored(teamId, change, audit) {
      const res = await doFetch(teamFlagUrl(teamId), {
        method: TEAM_FLAG_METHOD[change],
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: audit.actorId,
          folderName: audit.folderName,
          ...(audit.from !== undefined ? { from: audit.from } : {}),
        }),
      });
      await res.body?.cancel();
      if (!res.ok) throw new Error(`drive: index team flag ${res.status}`);
    },

    async setMirrored(personId, mirrored) {
      const res = await flag(personId, mirrored ? 'PUT' : 'DELETE');
      await res.body?.cancel();
      if (!res.ok) throw new Error(`drive: index flag ${res.status}`);
    },

    personIncluded: (personId, meter) => readFlag(personId, 'included', meter),

    isMirrored: (personId) => readFlag(personId, 'mirrored'),
  };
}
