// Which card types the boards on a tab take: a board takes the types its Card Types show (every type when it names
// none); an Archive board takes none.
import type { PlanBoardSetup } from './board';

export type CardTypesTaken =
  // No board on the tab at all.
  | { kind: 'none' }
  // Some board takes every type.
  | { kind: 'all' }
  // The boards take these types only (possibly none, when every board is an Archive board).
  | { kind: 'some'; types: ReadonlySet<string> };

export function cardTypesTakenOnTab(
  setups: readonly (Pick<PlanBoardSetup, 'addTypes' | 'archive'> | null | undefined)[],
): CardTypesTaken {
  const boards = setups.filter((s): s is Pick<PlanBoardSetup, 'addTypes' | 'archive'> => !!s);
  if (boards.length === 0) return { kind: 'none' };
  const types = new Set<string>();
  for (const b of boards) {
    if (b.archive) continue;
    if (!b.addTypes) return { kind: 'all' };
    for (const t of b.addTypes) types.add(t);
  }
  return { kind: 'some', types };
}
