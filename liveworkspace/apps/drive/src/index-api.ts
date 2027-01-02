// The index as a space's sync reaches it (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The index"), through the
// INDEX binding with INDEX_KEY_DRIVE: reading the space's items and folders as the admin who connected it
// (X-Index-App: drive, X-Index-Person, X-Index-Drive-Team), its flag with its audit rows, whether a person runs the space
// or is in it now, and which of a person's spaces have a sync. It only ever reads their work: nothing done in Drive
// comes back.

import {
  DRIVE_LIST_PAGES_MAX,
  isMirrorApp,
  type MirrorFolder,
  type MirrorItem,
  type DriveStoppedReason,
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
import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { setting, type Env } from './env';
import { meteredFetch, type Charge } from './mirror/meter';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';

/** A space's work, as one pass reads it. */
export type Picture = { items: MirrorItem[]; folders: MirrorFolder[]; trash: MirrorTrashed[] };

/** The three lists a picture is read from, page by page. */
export type PictureList = keyof Picture;
export const PICTURE_LISTS: readonly PictureList[] = ['items', 'folders', 'trash'];

/** One page of one list: its rows (in a picture whose other lists are empty), and the cursor of the next, or null. */
export type PicturePage = { picture: Picture; nextCursor: string | null };

export interface SpaceIndex {
  // The whole picture. Through the sync's runtime (mirror/picture.ts), `full: false` may read only what changed.
  picture(options?: { full?: boolean }): Promise<Picture>;
  // The live items changed at or after `since` (epoch ms), with every folder and the whole Trash.
  changedSince(since: number): Promise<Picture>;
  // One page of a list, from its first (`cursor` null) or from where the last page left off: a whole read that spans
  // passes (mirror/picture.ts) goes on from the cursor it kept. Keyset-paged, so a move or a delete shifts nothing.
  picturePage(list: PictureList, cursor: string | null): Promise<PicturePage>;
  // One item as the picture holds it (live, the space's, of a mirrored app), else null.
  readItem(id: string): Promise<MirrorItem | null>;
}

/** Whether a person runs a space and is in it now, whether its tier has the sync (drive.md "Pro"), and whether its flag is
 *  set: null where the index couldn't say. */
export type SpaceStanding = {
  admin: boolean | null;
  member: boolean | null;
  included: boolean | null;
  mirrored: boolean | null;
};

/** The standing, with the person's name now. */
export type SpaceAccess = SpaceStanding & { name: string | null };

/** What happened to a space's sync, for its flag and its audit log. `noted` sets the flag and logs nothing. */
export type SpaceChange =
  'connected' | 'noted' | 'renamed' | 'paused' | 'resumed' | 'disconnected' | 'stopped';

/** Who, and the folder's name (and before a rename), and why it stopped. */
export type SpaceDriveAudit = {
  actorId: string;
  folderName: string;
  from?: string;
  stopped?: DriveStoppedReason;
};

export interface IndexApi {
  // A space's work, read as the admin who connected its sync. Each request charged to `meter`, when given (a pass's
  // subrequest budget).
  forSpace(spaceId: string, adminId: string, meter?: Charge): SpaceIndex;
  // Where a person stands in a space now: a pass's gate.
  spaceStanding(spaceId: string, personId: string, meter?: Charge): Promise<SpaceStanding>;
  // The same, with their name now (null when accounts doesn't know it): the routes' check.
  spaceAccess(spaceId: string, personId: string): Promise<SpaceAccess>;
  // The space's flag and audit row, for a change to its sync.
  setSpaceMirrored(spaceId: string, change: SpaceChange, audit: SpaceDriveAudit): Promise<void>;
  // Which of these spaces have a sync, null when the index couldn't say.
  mirroredAmong(spaceIds: readonly string[]): Promise<string[] | null>;
}

// The name the service goes by to the index (its DRIVE_DELEGATE).
const DRIVE_DELEGATE = 'drive';
// The longest a flag write may take: a stop waits for it (mirror.ts `end`), and whoever is leaving waits for the stop.
const FLAG_TIMEOUT_MS = 5_000;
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

// The items the sync writes files for: the space's, live and not reached through a link, of every registered app (one
// held before its launch included).
function mirrorItems(items: readonly Item[], space: string): MirrorItem[] {
  return items.flatMap((i) =>
    inSpace(i.teamId, space) && i.trashedAt === null && i.sharedVia === null && isMirrorApp(i.app)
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

function mirrorFolders(folders: readonly Folder[], space: string): MirrorFolder[] {
  return folders
    .filter((f) => inSpace(f.teamId, space))
    .map((f) => ({ id: f.id, name: f.name, parentId: f.parentId, updatedAt: f.updatedAt }));
}

// The space's Trash, of every registered app.
function mirrorTrash(items: readonly Item[], space: string): MirrorTrashed[] {
  return items.flatMap((i) =>
    inSpace(i.teamId, space) && i.trashedAt !== null && isMirrorApp(i.app)
      ? [{ id: i.id, app: i.app, name: i.title, trashedAt: i.trashedAt ?? 0 }]
      : [],
  );
}

// The index narrows every list to the space already. It names a space's id on each row, but none on what its reader owns
// in the space made for them (one-explorer-contracts.md "A shared My Work"), whichever form it is in. An own space with
// another id is named like any other, since a sync reads as a person with no space of their own in hand.
const inSpace = (teamId: string | null, space: string): boolean =>
  teamId === space || (teamId === null && myWorkOwner(space) !== null);

export function createIndexApi(env: Env): IndexApi {
  const key = setting(env.INDEX_KEY_DRIVE) ?? '';
  const binding = env.INDEX;
  const base = binding ? BOUND_BASE : withoutTrailingSlashes(setting(env.INDEX_URL) ?? BOUND_BASE);
  const doFetch: typeof fetch = binding
    ? (input, init) => binding.fetch(input instanceof URL ? input.toString() : input, init)
    : (input, init) => fetch(input, init);

  // The index acting as the admin who connected a space's sync.
  function scoped(space: string, adminId: string, meter?: Charge): SpaceIndex {
    const client = createIndexClient({
      baseUrl: base,
      getToken: () => key,
      headers: {
        [INDEX_APP_HEADER]: DRIVE_DELEGATE,
        [INDEX_PERSON_HEADER]: adminId,
        [INDEX_DRIVE_TEAM_HEADER]: space,
      },
      fetch: meter ? meteredFetch(doFetch, meter) : doFetch,
    });
    // One page of each list as the index answers it.
    const pageOf = {
      items: (cursor: string | undefined, since?: number) =>
        client.listItems({
          team: space,
          limit: LIST_LIMIT_MAX,
          ...(since !== undefined ? { since } : {}),
          ...(cursor ? { cursor } : {}),
        }),
      folders: (cursor: string | undefined) =>
        client.listFolders({
          team: space,
          limit: LIST_LIMIT_MAX,
          ...(cursor ? { cursor } : {}),
        }),
      trash: (cursor: string | undefined) =>
        client.listTrash({
          team: space,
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
        items: mirrorItems(items, space),
        folders: mirrorFolders(folders, space),
        trash: mirrorTrash(trash, space),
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
          picture.items = mirrorItems(page.items, space);
          nextCursor = page.nextCursor;
        } else if (list === 'folders') {
          const page = await pageOf.folders(at);
          picture.folders = mirrorFolders(page.folders, space);
          nextCursor = page.nextCursor;
        } else {
          const page = await pageOf.trash(at);
          picture.trash = mirrorTrash(page.items, space);
          nextCursor = page.nextCursor;
        }
        return { picture, nextCursor: nextCursor || null };
      },
      async readItem(id) {
        try {
          const { item } = await client.getItem(id);
          return mirrorItems([item], space)[0] ?? null;
        } catch (err) {
          // Gone, or moved to another space: not in the picture.
          if (err instanceof IndexError && (err.status === 404 || err.status === 403)) return null;
          throw err;
        }
      },
    };
  }

  // /app/teams/:id/drive: the space's flag and its audit rows, and who runs it and is in it now.
  const flagUrl = (spaceId: string) => `${base}/app/teams/${encodeURIComponent(spaceId)}/drive`;
  const FLAG_METHOD = {
    connected: 'PUT',
    noted: 'PUT',
    renamed: 'PATCH',
    paused: 'PATCH',
    resumed: 'PATCH',
    disconnected: 'DELETE',
    stopped: 'DELETE',
  } as const satisfies Record<SpaceChange, string>;
  const bearer = { Authorization: `Bearer ${key}` };
  const yesNo = (value: unknown) => (typeof value === 'boolean' ? value : null);

  async function accessOf(
    spaceId: string,
    personId: string,
    named: boolean,
    meter?: Charge,
  ): Promise<SpaceAccess> {
    const read = meter ? meteredFetch(doFetch, meter) : doFetch;
    try {
      const query = `?person=${encodeURIComponent(personId)}${named ? '&name=1' : ''}`;
      const res = await read(`${flagUrl(spaceId)}${query}`, { headers: bearer });
      if (res.ok) {
        const body = (await res.json()) as Record<string, unknown>;
        const member = yesNo(body.member);
        // An index from before syncs belonged to spaces (CI deploys this Worker first) names no `member` and knows no
        // My Work, so what it says of one, its plan included, and its no to anyone, say nothing: unknown, asked again
        // (drive.md "While a deploy is under way").
        const unsure = member === null && (body.admin !== true || myWorkOwner(spaceId) !== null);
        return {
          admin: unsure ? null : yesNo(body.admin),
          member,
          included: unsure ? null : yesNo(body.included),
          mirrored: yesNo(body.mirrored),
          name: typeof body.name === 'string' ? body.name : null,
        };
      }
      await res.body?.cancel();
    } catch {
      // Unknown, as below.
    }
    return { admin: null, member: null, included: null, mirrored: null, name: null };
  }

  return {
    forSpace: scoped,

    async spaceStanding(spaceId, personId, meter) {
      const { name: _name, ...standing } = await accessOf(spaceId, personId, false, meter);
      return standing;
    },

    spaceAccess: (spaceId, personId) => accessOf(spaceId, personId, true),

    async setSpaceMirrored(spaceId, change, audit) {
      const res = await doFetch(flagUrl(spaceId), {
        method: FLAG_METHOD[change],
        headers: { ...bearer, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...audit,
          ...(change === 'noted' ? { quiet: true } : {}),
          ...(change === 'paused' || change === 'resumed' ? { paused: change === 'paused' } : {}),
        }),
        signal: AbortSignal.timeout(FLAG_TIMEOUT_MS),
      });
      await res.body?.cancel();
      if (!res.ok) throw new Error(`drive: index space flag ${res.status}`);
    },

    async mirroredAmong(spaceIds) {
      if (spaceIds.length === 0) return [];
      try {
        const res = await doFetch(`${base}/app/drive/spaces?ids=${spaceIds.join(',')}`, {
          headers: bearer,
        });
        if (res.ok) {
          const { mirrored } = (await res.json()) as { mirrored?: unknown };
          return Array.isArray(mirrored) ? spaceIds.filter((id) => mirrored.includes(id)) : null;
        }
        await res.body?.cancel();
      } catch {
        // Unknown, as below.
      }
      return null;
    },
  };
}
