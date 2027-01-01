// Automations: the Scheduled and On a Date triggers, checked (liveworkspace/docs/specs/018-automations/automations.md "Triggers every
// app has"). Read with the primitives of validate-read.ts, so a part at fault throws its refusal for readRuleShell
// (validate.ts) to answer. Pure.

import { dayInYear, isDay, yearOf } from './dates';
import type { AutomationOnDate, AutomationScheduled } from './types';
import { clock, obj, refuse, whole, type Obj } from './validate-read';

const EVERY = new Set(['day', 'weekday', 'week', 'month']);

function readWeekdays(v: unknown, path: string): number[] {
  if (!Array.isArray(v) || v.length === 0 || v.length > 7)
    refuse(path, `${path} must name 1 to 7 days`);
  const days = (v as unknown[]).map((d, i) => whole(d, `${path}.${i}`, 0, 6));
  return [...new Set(days)].sort((a, b) => a - b);
}

export function readScheduled(t: Obj): AutomationScheduled {
  const every = t['every'];
  if (typeof every !== 'string' || !EVERY.has(every))
    refuse('trigger.every', 'trigger.every must be day, weekday, week or month');
  const at = clock(t['at'], 'trigger.at');
  if (every === 'week')
    return { kind: 'scheduled', every, days: readWeekdays(t['days'], 'trigger.days'), at };
  if (every === 'month')
    return {
      kind: 'scheduled',
      every,
      dayOfMonth: whole(t['dayOfMonth'], 'trigger.dayOfMonth', 1, 31),
      at,
    };
  return { kind: 'scheduled', every: every as 'day' | 'weekday', at };
}

const readDate = (v: unknown, path: string): string =>
  isDay(v) ? v : refuse(path, `${path} must be a day, as 2027-01-14`);

/** On a Date. `ends`: whether the app's rules may have an end, which must be after the start. */
export function readOnDate(t: Obj, ends: boolean): AutomationOnDate {
  const on = readDate(t['on'], 'trigger.on');
  const at = clock(t['at'], 'trigger.at');
  const every = t['yearly'];
  if (every !== undefined && typeof every !== 'boolean')
    refuse('trigger.yearly', 'trigger.yearly must be true or false');
  const yearly = every ? { yearly: true as const } : {};
  if (t['until'] === undefined || t['until'] === null)
    return { kind: 'on_date', on, at, ...yearly };
  if (!ends)
    refuse('trigger.until', 'trigger.until is not used here: a date has no end in this app');
  const raw = obj(t['until'], 'trigger.until');
  const until = {
    on: readDate(raw['on'], 'trigger.until.on'),
    at: clock(raw['at'], 'trigger.until.at'),
  };
  if (`${until.on} ${until.at}` <= `${on} ${at}`)
    refuse('trigger.until', 'trigger.until must be after the start');
  // One time round ends before the next begins.
  if (every && `${until.on} ${until.at}` >= `${dayInYear(on, yearOf(on) + 1)} ${at}`)
    refuse('trigger.until', 'trigger.until must be less than a year after the start, every year');
  return { kind: 'on_date', on, at, until, ...yearly };
}
