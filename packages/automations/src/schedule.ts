// Automations: when a time trigger's moments come (liveworkspace/docs/specs/018-automations/automations.md "Triggers
// every app has", "Runs, limits and loops"). A Scheduled trigger falls on the days its recurrence does (every day,
// weekday, chosen weekdays, a day of the month, past the month's end its last day: dates.ts occursOn); any other time
// trigger an app has falls on every day; each at its quarter-hour time in the rule's time zone (dates.ts clockMoment:
// a skipped time runs at the first minute after the change, a repeated one once, at the first). `nextMoment` is the
// schedule's next wake; `latestMissed` the one moment a late wake runs, never one more than a day late. Pure.

import { RECURRENCE_SEARCH_DAYS, addDays, clockMoment, localDay, occursOn } from './dates';
import { AUTOMATION_LATE_MAX_MS } from './limits';
import type { AutomationClock, AutomationOnDate, AutomationScheduled } from './types';

// A trigger with a time of day: Scheduled, On a Date, or an app's own (which fires every day).
export type AutomationTimed =
  AutomationScheduled | AutomationOnDate | { kind: string; at: AutomationClock };

const isOnDate = (t: AutomationTimed): t is AutomationOnDate => t.kind === 'on_date';

// On a Date's moments, in order: its day's, and its end's when it has one.
export function dateMoments(t: AutomationOnDate, timeZone: string): number[] {
  const at = (on: string, time: AutomationClock) =>
    clockMoment(on, clockMinutes(time) ?? 0, timeZone);
  return t.until ? [at(t.on, t.at), at(t.until.on, t.until.at)] : [at(t.on, t.at)];
}

// A rule's time: 'HH:MM', 24-hour, on the quarter hour.
const CLOCK = /^([01]\d|2[0-3]):(00|15|30|45)$/;

// Minutes past midnight a time names, or null when it is not one a rule may hold.
export function clockMinutes(at: unknown): number | null {
  const m = typeof at === 'string' ? CLOCK.exec(at) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// "9:00", "17:45": a time as a rule's words read it, the same for everyone. A screen gives its reader's own clock to
// the words in its place (`ClockWords`: @liveworkspace/automations-ui run-words.ts readerClock).
export type ClockWords = (at: AutomationClock) => string;
export const clockWords = (at: AutomationClock): string =>
  at === '00:00' ? 'Midnight' : at === '12:00' ? 'Noon' : at.replace(/^0(\d)/, '$1');

// Whether the trigger has a moment on `day`.
export function firesOn(trigger: AutomationTimed, day: string): boolean {
  if (isOnDate(trigger)) return day === trigger.on || day === trigger.until?.on;
  if (trigger.kind !== 'scheduled') return true;
  const scheduled = trigger as AutomationScheduled;
  return occursOn(
    {
      every: scheduled.every,
      ...(scheduled.days ? { days: scheduled.days } : {}),
      ...(scheduled.dayOfMonth ? { date: scheduled.dayOfMonth } : {}),
    },
    day,
  );
}

// The trigger's moment on `day` in `timeZone` (whether or not it fires that day).
export const momentOn = (trigger: AutomationTimed, day: string, timeZone: string): number =>
  clockMoment(day, clockMinutes(trigger.at) ?? 0, timeZone);

// The first moment strictly after `after`, or null when none comes: a Scheduled's always does within a year and a
// month, an On a Date's no more once its last day has passed.
export function nextMoment(
  trigger: AutomationTimed,
  timeZone: string,
  after: number,
): number | null {
  if (isOnDate(trigger)) return dateMoments(trigger, timeZone).find((at) => at > after) ?? null;
  const first = localDay(after, timeZone);
  for (let i = 0; i <= RECURRENCE_SEARCH_DAYS; i += 1) {
    const day = addDays(first, i);
    if (!firesOn(trigger, day)) continue;
    const at = momentOn(trigger, day, timeZone);
    if (at > after) return at;
  }
  return null;
}

// Days back a late wake looks: a moment at most a day late lies on today or one of the two days before (a day can
// be 25 hours long).
const LATE_DAYS = 3;

// The one moment a wake at `now` runs: the latest after `since` and at or before `now`, if it is at most
// AUTOMATION_LATE_MAX_MS late; every moment missed before it never runs (late, never a burst). Null for none.
export function latestMissed(
  trigger: AutomationTimed,
  timeZone: string,
  since: number,
  now: number,
): number | null {
  if (isOnDate(trigger)) {
    const at = dateMoments(trigger, timeZone)
      .filter((m) => m > since && m <= now)
      .at(-1);
    return at !== undefined && now - at <= AUTOMATION_LATE_MAX_MS ? at : null;
  }
  const today = localDay(now, timeZone);
  for (let i = 0; i < LATE_DAYS; i += 1) {
    const day = addDays(today, -i);
    if (!firesOn(trigger, day)) continue;
    const at = momentOn(trigger, day, timeZone);
    if (at > now) continue;
    return at > since && now - at <= AUTOMATION_LATE_MAX_MS ? at : null;
  }
  return null;
}
