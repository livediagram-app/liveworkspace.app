// What a save to one record means to rules and to people: read from the record before and after it.
import type { Action, PersonRecord } from '@livepeople/people';
import type { ItemEventData } from '@liveworkspace/automations/item';

export type Happened = {
  kind: 'catchup_finished' | 'performance_added' | 'action_created';
  key: string;
  data?: ItemEventData;
};

const agreed = (record: PersonRecord | null): readonly Action[] =>
  record?.kind === 'catchup' && !record.draft ? record.actions : [];

export function happened(
  id: string,
  before: PersonRecord | null,
  after: PersonRecord | null,
): Happened[] {
  const found: Happened[] = [];
  if (after?.kind === 'performance' && !before) found.push({ kind: 'performance_added', key: id });
  if (after?.kind === 'catchup' && !after.draft && (before?.kind !== 'catchup' || before.draft))
    found.push({ kind: 'catchup_finished', key: id, data: { record: id } });
  const known = new Set(agreed(before).map((action) => action.id));
  for (const { id: action, text, due } of agreed(after))
    if (!known.has(action))
      found.push({
        kind: 'action_created',
        key: action,
        data: { 'action.text': text, 'action.due': due ?? '' },
      });
  return found;
}

/** The open actions this save gave to someone else. */
export function assigned(
  before: PersonRecord | null,
  after: PersonRecord | null,
  by: string,
): Action[] {
  const had = new Map(agreed(before).map((action) => [action.id, action.assignee]));
  return agreed(after).filter(
    ({ id, assignee, doneOn }) =>
      assignee && !doneOn && assignee !== by && had.get(id) !== assignee,
  );
}
