// How many files each space's Archive holds, as far as this page knows (liveworkspace/docs/specs/004-index/
// one-explorer.md "A space's tabs"): the Archive tab shows only while there is something in it. The Trash's counts
// (trash-count.ts), kept beside them under keys of their own: a read the page already makes says the number, and the
// Explorer's own archive, Bring Back, Delete and Restore move it at once.

import { moveTrashCount, noteTrashCount, useTrashCount } from './trash-count';

// No team's id holds a space, so this is never one's Trash.
const keyOf = (team: string | null) => `archive ${team ?? ''}`;

/** A read that started at `startedAt` (trashStamp) found `count` archived in the space (`team` null: My Work). */
export const noteArchiveCount = (
  client: object,
  team: string | null,
  count: number,
  startedAt?: number,
): void => noteTrashCount(client, keyOf(team), count, startedAt);

/** `by` files went in (+) or out (-) of the space's Archive; answers a function that takes it back. */
export const moveArchiveCount = (client: object, team: string | null, by: number): (() => void) =>
  by === 0 ? () => {} : moveTrashCount(client, keyOf(team), by);

/** How many the space's Archive holds; null while no read has said. `team` undefined: none asked (Offline). */
export const useArchiveCount = (client: object, team: string | null | undefined): number | null =>
  useTrashCount(client, team === undefined ? null : keyOf(team));
