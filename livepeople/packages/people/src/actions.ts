// The action list (livepeople/docs/specs/006-person/records.md "Actions"): every action agreed in a catchup, with where it
// came from.
import type { Action, PersonRecord } from './records';

export type ActionRow = { recordId: string; from: string; action: Action };

/** Every agreed action, the soonest due first, then the undated in the order they were agreed. A draft's aren't agreed. */
export function actionsOf(rows: readonly { id: string; record: PersonRecord }[]): ActionRow[] {
  const found: ActionRow[] = [];
  for (const { id, record } of rows)
    if (record.kind === 'catchup' && !record.draft)
      for (const action of record.actions) found.push({ recordId: id, from: record.date, action });
  // Past any real day, so no due day sorts last.
  const due = (row: ActionRow) => row.action.due ?? '~';
  return found.sort(
    (a, b) =>
      Number(due(a) > due(b)) - Number(due(a) < due(b)) ||
      Number(a.from > b.from) - Number(a.from < b.from),
  );
}

export const isOverdue = (
  { due, doneOn }: Pick<Action, 'due' | 'doneOn'>,
  today: string,
): boolean => due !== null && doneOn === null && today > due;
