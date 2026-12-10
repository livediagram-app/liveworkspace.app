// What the header's widgets and a column's count say in plain words (docs/specs/026-plan/board-widgets.md "Widgets
// speak plainly", Work Tracker 1644): a newcomer reads each without knowing the jargon (WIP, a bare "4/12"), and each
// has a hover card explaining it. Pure, so the words are tested without a board.

// "Done", "Done and Won't Do", "Shipped, Done and Won't Do".
function names(list: readonly string[]): string {
  if (list.length < 2) return list[0] ?? '';
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

// Completion's words: "4 of 12 done", its spoken summary and what its hover card explains.
export function completionWords(
  done: number,
  total: number,
  pct: number,
  doneColumns: readonly string[],
): { title: string; spoken: string; hint: string } {
  return {
    title: `${pct}% done`,
    spoken: `${done} of ${total} ${total === 1 ? 'card' : 'cards'} done, ${pct}%`,
    hint: `Cards in a done column count as done: ${names(doneColumns)}.`,
  };
}

// WIP Alerts' hover card.
export const WIP_TITLE = 'Work limits';
export const WIP_HINT =
  'A column’s work limit (its WIP limit) is the most cards it should hold at once. A column over it turns amber.';

// WIP Alerts' spoken summary.
export function wipSpoken(over: number): string {
  if (over === 0) return 'Every column within its work limit';
  return over === 1 ? '1 column over its work limit' : `${over} columns over their work limit`;
}

// A column head's count against its limit: never a bare "3 / 4" (plan-board.md "What the board shows").
export const LIMIT_HINT =
  'This column’s work limit (WIP limit): the most cards it should hold at once, so work is finished before more starts.';
export function limitWords(count: number, limit: number): string {
  return `${count} of ${limit} max${count > limit ? ', over the limit' : ''}`;
}
