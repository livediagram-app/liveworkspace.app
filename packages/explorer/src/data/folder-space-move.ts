// A folder's move to another space, as the Explorer asks for it (liveworkspace/docs/specs/004-index/
// one-explorer-contracts.md "Moving a folder to another space"). The index decides everything; this sends it, says a
// refusal in words, and, when the answer was lost on the way, looks where the folder is before anything is said.

import {
  IndexError,
  LIST_LIMIT_MAX,
  type Folder,
  type FolderMoved,
  type IndexClient,
  type UpdateFolderInput,
} from '@liveworkspace/index-client';
import { isolated } from '../quoted';
import { failureText } from './errors';

export type SpaceMoveResult =
  | { ok: true; folder: Folder; moved: FolderMoved | null }
  // `reread`: what is in it changed, so it is read and asked again; `again`: the same move may work if tried again.
  | { ok: false; words: string; reread: boolean; again: boolean };

const NOT_IN = (from: string, to: string) =>
  `You need to be in both ${isolated(from)} and ${isolated(to)} to move this. Nothing has moved.`;
const NOT_MOVED = 'Nothing has moved. Try again.';

/** Why a move to another space, or its plan, was refused, and whether trying again could help. */
export function moveRefusal(
  error: unknown,
  from: string,
  to: string,
): { words: string; again: boolean } {
  const code = error instanceof IndexError ? error.code : null;
  switch (code) {
    case 'not_team_member':
    case 'forbidden':
      return { words: NOT_IN(from, to), again: false };
    case 'not_found':
      return {
        words: `This folder isn’t in ${isolated(from)} any more: it was moved or deleted, or you were removed.`,
        again: false,
      };
    case 'folder_not_found':
      return {
        words: 'The folder it was going into is gone. Nothing has moved. Pick another place.',
        again: false,
      };
    case 'folder_too_large':
    case 'folder_blocked':
    case 'folder_changed':
      return {
        words: 'The folder changed as it was about to move, so nothing has moved.',
        again: true,
      };
  }
  return { words: failureText(error, NOT_MOVED), again: true };
}

const REREAD = new Set(['folder_changed', 'folder_blocked', 'folder_too_large']);

/** The folder as it is listed in that space now, or null when it isn't there. */
async function foundIn(
  client: IndexClient,
  id: string,
  teamId: string | null,
): Promise<Folder | null> {
  let cursor: string | undefined;
  do {
    const page = await client.listFolders({
      team: teamId ?? 'personal',
      limit: LIST_LIMIT_MAX,
      cursor,
    });
    const found = page.folders.find((f) => f.id === id && f.teamId === teamId);
    if (found) return found;
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return null;
}

export async function sendSpaceMove(
  client: IndexClient,
  id: string,
  input: UpdateFolderInput & { teamId: string | null },
  names: { from: string; to: string },
): Promise<SpaceMoveResult> {
  try {
    const { folder, moved } = await client.updateFolder(id, input);
    return { ok: true, folder, moved: moved ?? null };
  } catch (error) {
    // No answer from the index: it may have moved all the same.
    if (!(error instanceof IndexError) || error.status >= 500) {
      const there = await foundIn(client, id, input.teamId).catch(() => null);
      if (there) return { ok: true, folder: there, moved: null };
    }
    const reread = error instanceof IndexError && REREAD.has(error.code ?? '');
    if (reread)
      return {
        ok: false,
        words: 'Something in this folder changed just now, so nothing has moved. Check it again.',
        reread,
        again: true,
      };
    return { ok: false, reread, ...moveRefusal(error, names.from, names.to) };
  }
}
