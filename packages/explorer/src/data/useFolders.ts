'use client';

// Every folder the person can reach, personal and each joined team's, loaded once (page after page at the
// index's maximum, usually one request) and kept in memory: the sidebar tree, the breadcrumbs, the move
// dialog and each list's folder rows all read this one copy, so no view asks for folders again. Create,
// rename, move and delete change it at once and take the change back when the index refuses.

import { useCallback, useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react';
import type { Folder, IndexClient } from '@liveworkspace/index-client';
import { LIST_LIMIT_MAX } from '@liveworkspace/index-client';
import type { OrganiseTelemetry } from '../types';
import { failureText, isAbort } from './errors';
import { sendSpaceMove, type SpaceMoveResult } from './folder-space-move';
import { quoted } from '../quoted';
import { compareNames } from './name-order';

export type FolderStore = {
  folders: Folder[];
  byId: Map<string, Folder>;
  // Folders under a parent (null: the scope's root), per scope (null: personal), name order.
  childrenOf: (parentId: string | null, teamId: string | null) => Folder[];
  loading: boolean;
  error: boolean;
  create: (input: {
    name: string;
    parentId: string | null;
    teamId: string | null;
  }) => Promise<Folder | null>;
  rename: (id: string, name: string) => Promise<boolean>;
  move: (id: string, parentId: string | null) => Promise<boolean>;
  /** Moves a folder, and everything in it, to another space: shown only once the index has moved it, whole. */
  moveToSpace: (
    id: string,
    to: { teamId: string | null; parentId: string | null },
    names: { from: string; to: string },
    // The plan the person agreed to, or the move this one undoes.
    held?: { expect?: string; undo?: string },
  ) => Promise<SpaceMoveResult>;
  remove: (id: string) => Promise<boolean>;
  reload: () => void;
};

type Saving = {
  taken: string | null;
  waiting: { value: string | null }[];
  refused: boolean;
};

// Folders past this many pages are not loaded (100,000 folders); a guard, not a limit anyone meets.
const MAX_PAGES = 500;

export function useFolderStore(
  client: IndexClient,
  onError: (text: string) => void,
  onTreeChanged: () => void,
  // Folder·Created / Renamed / Moved / Deleted, once the index took the change.
  onOrganise?: OrganiseTelemetry,
  // A folder the index deleted: anything still standing for a move into it is dropped.
  onFolderGone?: (id: string) => void,
): FolderStore {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(folders);
  useInsertionEffect(() => {
    latest.current = folders;
  });

  // The folders made here since the read went out: its answer may be older, and never takes them back.
  const madeSince = useRef<Folder[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const made: Folder[] = [];
    madeSince.current = made;
    (async () => {
      const all: Folder[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_PAGES; page++) {
        const res = await client.listFolders(
          { limit: LIST_LIMIT_MAX, cursor },
          { signal: controller.signal },
        );
        all.push(...res.folders);
        if (!res.nextCursor) break;
        cursor = res.nextCursor;
      }
      const listed = new Set(all.map((f) => f.id));
      setFolders([...all, ...made.filter((f) => !listed.has(f.id))]);
      setError(false);
      setLoading(false);
    })().catch((e: unknown) => {
      if (isAbort(e)) return;
      setError(true);
      setLoading(false);
    });
    return () => controller.abort();
  }, [client, attempt]);

  const byId = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);
  const children = useMemo(() => {
    const map = new Map<string, Folder[]>();
    for (const f of folders) {
      const key = `${f.teamId ?? ''}/${f.parentId ?? ''}`;
      const list = map.get(key);
      if (list) list.push(f);
      else map.set(key, [f]);
    }
    for (const list of map.values()) list.sort((a, b) => compareNames(a.name, b.name));
    return map;
  }, [folders]);
  const childrenOf = useCallback(
    (parentId: string | null, teamId: string | null) =>
      children.get(`${teamId ?? ''}/${parentId ?? ''}`) ?? NONE,
    [children],
  );

  // Applies `change` now; on a refusal applies `revert`, which takes back only this change, so another
  // change made meanwhile stays.
  const optimistic = useCallback(
    async <T>(
      change: (all: Folder[]) => Folder[],
      revert: (all: Folder[]) => Folder[],
      call: () => Promise<T>,
      fallback: string,
    ): Promise<T | undefined> => {
      setFolders(change);
      try {
        return await call();
      } catch (e) {
        setFolders(revert);
        onError(failureText(e, fallback));
        return undefined;
      }
    },
    [onError],
  );

  // A folder as a refusal names it: the folder “Boards”, read before the change is applied.
  const folderNamed = useCallback((id: string) => {
    const folder = latest.current.find((f) => f.id === id);
    return folder ? `the folder ${quoted(folder.name)}` : 'that folder';
  }, []);

  const create = useCallback<FolderStore['create']>(
    async ({ name, parentId, teamId }) => {
      const now = Date.now();
      const id = newId();
      const draft: Folder = {
        id,
        name,
        parentId,
        teamId,
        ownerId: '',
        createdAt: now,
        updatedAt: now,
      };
      const keepMade = (folder: Folder | null) => {
        const at = madeSince.current.findIndex((f) => f.id === id);
        madeSince.current.splice(at < 0 ? 0 : at, at < 0 ? 0 : 1, ...(folder ? [folder] : []));
      };
      keepMade(draft);
      const res = await optimistic(
        (all) => [...all, draft],
        (all) => all.filter((f) => f.id !== id),
        () => client.createFolder({ id, name, parentId, teamId }),
        `Couldn’t make the folder ${quoted(name)}. Try again.`,
      );
      keepMade(res?.folder ?? null);
      if (!res) return null;
      onOrganise?.('Folder·Created', teamId ? 'Team' : null);
      setFolders((all) => all.map((f) => (f.id === id ? res.folder : f)));
      return res.folder;
    },
    [client, optimistic, onOrganise],
  );

  // The names and places still being saved, by folder and field: what the index last took, and what it has yet to
  // answer, oldest first. A refusal takes back its own change alone: the newest still standing shows.
  const saving = useRef(new Map<string, Saving>());
  const patchOne = useCallback(
    async <K extends 'name' | 'parentId'>(
      id: string,
      field: K,
      value: Folder[K],
      call: () => Promise<unknown>,
      fallback: string,
    ) => {
      const old = latest.current.find((f) => f.id === id);
      if (!old) return false;
      const key = `${id}/${field}`;
      const entry = saving.current.get(key) ?? { taken: old[field], waiting: [], refused: false };
      saving.current.set(key, entry);
      const mine = { value };
      entry.waiting.push(mine);
      const show = (shown: string | null) =>
        setFolders((all) => all.map((f) => (f.id === id ? { ...f, [field]: shown } : f)));
      // Drops this change, and on success the older ones with it: an answer to one of those is older news. False when a
      // newer change already dropped it.
      const settle = (taken: boolean) => {
        const at = entry.waiting.indexOf(mine);
        if (at < 0) return false;
        if (taken) entry.taken = value;
        entry.waiting.splice(taken ? 0 : at, taken ? at + 1 : 1);
        if (entry.waiting.length === 0) saving.current.delete(key);
        return true;
      };
      const standing = () => {
        const newest = entry.waiting.at(-1);
        return newest ? newest.value : entry.taken;
      };
      show(value);
      try {
        await call();
        // A newer change refused meanwhile showed what stood before this one.
        if (settle(true) && entry.refused) show(standing());
        return true;
      } catch (e) {
        entry.refused = true;
        if (settle(false)) show(standing());
        onError(failureText(e, fallback));
        return false;
      }
    },
    [onError],
  );

  const rename = useCallback<FolderStore['rename']>(
    async (id, name) => {
      const ok = await patchOne(
        id,
        'name',
        name,
        () => client.updateFolder(id, { name }),
        `Couldn’t rename ${folderNamed(id)}. Try again.`,
      );
      if (ok) onOrganise?.('Folder·Renamed', null);
      return ok;
    },
    [client, patchOne, onOrganise, folderNamed],
  );

  const move = useCallback<FolderStore['move']>(
    async (id, parentId) => {
      const ok = await patchOne(
        id,
        'parentId',
        parentId,
        () => client.updateFolder(id, { parentId }),
        `Couldn’t move ${folderNamed(id)}. Try again.`,
      );
      if (ok) onOrganise?.('Folder·Moved', null);
      return ok;
    },
    [client, patchOne, onOrganise, folderNamed],
  );

  const moveToSpace = useCallback<FolderStore['moveToSpace']>(
    async (id, to, names, held = {}) => {
      const result = await sendSpaceMove(client, id, { ...to, ...held }, names);
      if (!result.ok) return result;
      setFolders((all) => {
        const known = new Map(all.map((f) => [f.id, f]));
        return all.map((f) =>
          f.id === id
            ? result.folder
            : isWithin(known, f.id, id)
              ? { ...f, teamId: result.folder.teamId }
              : f,
        );
      });
      onOrganise?.('Folder·Moved', null);
      // The files moved with it, and a subfolder made there meanwhile did too.
      setAttempt((n) => n + 1);
      onTreeChanged();
      return result;
    },
    [client, onOrganise, onTreeChanged],
  );

  // The index moves a deleted folder's children (folders and items) up a level; the tree does the same at
  // once, and the lists reload once it is done, since items moved too.
  const remove = useCallback<FolderStore['remove']>(
    async (id) => {
      const gone = latest.current.find((f) => f.id === id);
      if (!gone) return false;
      const movedUp = new Set(latest.current.filter((f) => f.parentId === id).map((f) => f.id));
      const ok =
        (await optimistic(
          (all) =>
            all
              .filter((f) => f.id !== id)
              .map((f) => (movedUp.has(f.id) ? { ...f, parentId: gone.parentId } : f)),
          // One moved elsewhere meanwhile stays where it went.
          (all) => [
            ...all.map((f) =>
              movedUp.has(f.id) && f.parentId === gone.parentId ? { ...f, parentId: id } : f,
            ),
            gone,
          ],
          async () => {
            await client.deleteFolder(id);
            return true;
          },
          `Couldn’t delete the folder ${quoted(gone.name)}. Try again.`,
        )) === true;
      if (ok) {
        onOrganise?.('Folder·Deleted', null);
        onFolderGone?.(id);
        onTreeChanged();
      }
      return ok;
    },
    [client, optimistic, onTreeChanged, onOrganise, onFolderGone],
  );

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return useMemo(
    () => ({
      folders,
      byId,
      childrenOf,
      loading,
      error,
      create,
      rename,
      move,
      moveToSpace,
      remove,
      reload,
    }),
    [folders, byId, childrenOf, loading, error, create, rename, move, moveToSpace, remove, reload],
  );
}

const NONE: Folder[] = [];

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

/** The folders from the root down to `id`, for breadcrumbs. */
export function folderPath(byId: Map<string, Folder>, id: string | null): Folder[] {
  const path: Folder[] = [];
  const seen = new Set<string>();
  let at = id ? byId.get(id) : undefined;
  while (at && !seen.has(at.id)) {
    seen.add(at.id);
    path.unshift(at);
    at = at.parentId ? byId.get(at.parentId) : undefined;
  }
  return path;
}

/** Whether `id` is `ancestor` or sits anywhere under it (a folder cannot move into itself). */
export function isWithin(byId: Map<string, Folder>, id: string, ancestor: string): boolean {
  return folderPath(byId, id).some((f) => f.id === ancestor);
}
