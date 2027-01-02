// What to bring up next time (livemanage/docs/specs/006-person/records.md "Reminders"). A reminder belongs to the person,
// so it comes up in each catchup until it is ticked.
import { isDay } from './dates';
import { attempt, check, isFields, isId, orNull, written } from './read';
import { RECORD_LIMITS } from './records';

/** How many can be waiting at once. Those ticked don't count. */
export const REMINDERS_MAX = 200;

/** `after`: the catchup it was moved past, so it waits for the one after. */
export type Reminder = { id: string; text: string; doneOn: string | null; after: string | null };

export const openReminders = (reminders: readonly Pick<Reminder, 'doneOn'>[]): number =>
  reminders.filter(({ doneOn }) => doneOn === null).length;

/** The reminders to show in the catchup `catchupId`, or before the next one has started (null). */
export const bringUp = (reminders: readonly Reminder[], catchupId: string | null): Reminder[] =>
  reminders.filter((r) => r.doneOn === null && (catchupId === null || r.after !== catchupId));

/** The reminder in `value`, or null where any of it is wrong. */
export function readReminder(value: unknown): Reminder | null {
  const read = attempt(() => {
    const row = check('reminder', value, isFields);
    return {
      id: check('id', row.id, isId),
      text: check('text', row.text, written(RECORD_LIMITS.actionText)).trim(),
      doneOn: check('doneOn', row.doneOn ?? null, orNull(isDay)),
      after: check('after', row.after ?? null, orNull(isId)),
    };
  });
  return read.ok ? read.value : null;
}
