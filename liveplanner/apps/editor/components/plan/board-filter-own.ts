// A guest's own board filter (docs/specs/026-plan/board-widgets.md "The board's filter", Work Tracker 1890): someone
// without an account narrows their own screen, never the board, kept per board on this browser. Read and written
// through the safe storage helpers, so a browser that refuses storage keeps it for the page alone.
import { isBoardFilter, readBoardFilter, type BoardFilter } from '@liveplanner/items';
import {
  readLocalStorageSafe,
  writeLocalStorageSafe,
} from '@liveworkspace/workbench/lib/local-storage-safe';

const OWN_PREFIX = 'liveplanner:board-filter-own:';

export const boardFilterOwnKey = (boardId: string): string => `${OWN_PREFIX}${boardId}`;

// What this browser keeps for a board: `{ filter }` (undefined once cleared) when the guest has set one, null when
// they never have (or what is kept doesn't read), so the board's own shows.
export function readOwnBoardFilter(boardId: string): { filter: BoardFilter | undefined } | null {
  const raw = readLocalStorageSafe(boardFilterOwnKey(boardId));
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isBoardFilter(parsed) ? { filter: readBoardFilter(parsed) } : null;
  } catch {
    return null;
  }
}

export function writeOwnBoardFilter(boardId: string, filter: BoardFilter | undefined): void {
  writeLocalStorageSafe(boardFilterOwnKey(boardId), JSON.stringify(filter ?? {}));
}
