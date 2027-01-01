// The action list (livepeople/docs/specs/006-person/records.md "Actions"): every action agreed in a catchup or a
// meeting, made from a journey's step or added on its own, with where it came from.
import type {
  Action,
  Catchup,
  Journey,
  Meeting,
  PersonRecord,
  RecordKind,
  SoloAction,
} from './records';

/** Whether a record is of a kind that can have actions. */
export const holdsActions = (
  record: PersonRecord,
): record is Catchup | Meeting | Journey | SoloAction =>
  record.kind !== 'performance' && record.kind !== 'comment';

/** What an action's record is called where the action is shown without it. */
export const sourceWord = (kind: RecordKind | undefined): string =>
  kind === 'meeting'
    ? 'Meeting'
    : kind === 'journey'
      ? 'Journey'
      : kind === 'action'
        ? 'Action'
        : 'Catchup';

/** The actions a record holds, a draft's included. */
export const actionsIn = (record: PersonRecord): readonly Action[] =>
  holdsActions(record) ? (record.actions ?? []) : [];

/** Those that were agreed: a draft's aren't yet. */
export const agreedIn = (record: PersonRecord): readonly Action[] =>
  record.kind === 'catchup' && record.draft ? [] : actionsIn(record);

/** The same record with each of its actions changed. */
export const withActions = (
  record: PersonRecord,
  change: (action: Action) => Action,
): PersonRecord =>
  record.kind === 'action'
    ? { ...record, actions: [change(record.actions[0])] }
    : holdsActions(record)
      ? { ...record, actions: actionsIn(record).map(change) }
      : record;

export type ActionRow = { recordId: string; from: string; action: Action };

/** Every agreed action, the soonest due first, then the undated in the order they were agreed. A draft's aren't agreed. */
export function actionsOf(rows: readonly { id: string; record: PersonRecord }[]): ActionRow[] {
  const found: ActionRow[] = [];
  for (const { id, record } of rows)
    for (const action of agreedIn(record)) found.push({ recordId: id, from: record.date, action });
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
