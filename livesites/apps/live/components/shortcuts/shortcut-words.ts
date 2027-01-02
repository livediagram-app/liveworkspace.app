// What the shortcuts say of their rules (docs/specs/013-workspace/automations.md "Shortcuts"): when a rule publishes,
// what state it is in and why, in the reader's own dates and clock. Pure.

import {
  AUTOMATION_FAILURES_TO_PAUSE,
  RUNS_USED,
  type AutomationOnDate,
  type AutomationScheduled,
} from '@liveworkspace/automations';
import { accessPauseWords, isAccessPause } from '@liveworkspace/automations/cross-app';
import { ON_DATE } from '@liveworkspace/automations/item';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import { readerClock } from '@liveworkspace/automations-ui/run-words';
import { DAY_LONG_MONTH, TIME, WEEKDAY, dateFormat } from '@liveworkspace/ui/date-format';
import type { StoppedPublish } from '@livesites/api-schema/publish';

const DAY_MS = 86_400_000;
const FULL_DAY = dateFormat({ weekday: 'long', day: 'numeric', month: 'long' });
const SHORT_DAY = dateFormat({ weekday: 'short', day: 'numeric', month: 'long' });

// A plain day, or a weekday by number, as a date of the browser's own to format: noon, clear of any clock change.
const dayDate = (day: string): Date => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y!, m! - 1, d, 12);
};
/** "Friday", for 0 Sunday to 6 Saturday. */
export const weekdayWord = (day: number, locale?: string): string =>
  WEEKDAY.format(new Date(2026, 1, 1 + day, 12), locale);
/** "14 January". */
export const dayWord = (day: string, locale?: string): string =>
  DAY_LONG_MONTH.format(dayDate(day), locale);
/** "Thu 14 January". */
export const shortDayWord = (day: string, locale?: string): string =>
  SHORT_DAY.format(dayDate(day), locale);

type WhenRule = Pick<ItemListedRule, 'trigger' | 'timeZone'>;

// Whose clock, where it isn't the reader's own.
const zoneTail = (timeZone: string, here: string): string =>
  timeZone === here ? '' : ` (${timeZone})`;

/** When a rule publishes by the clock: "every Friday at 17:00", "on Thursday 14 January at 09:00". */
export function publishTime(rule: WhenRule, here: string, locale?: string): string {
  const at = ` at ${readerClock(String(rule.trigger['at']), locale)}${zoneTail(rule.timeZone, here)}`;
  if (rule.trigger.kind === ON_DATE) {
    const on = (rule.trigger as unknown as AutomationOnDate).on;
    return `on ${FULL_DAY.format(dayDate(on), locale)}${at}`;
  }
  const t = rule.trigger as unknown as AutomationScheduled;
  switch (t.every) {
    case 'day':
      return `every day${at}`;
    case 'weekday':
      return `every weekday${at}`;
    case 'month':
      return `on day ${t.dayOfMonth ?? 1} of every month${at}`;
    case 'week':
      return `every ${(t.days ?? []).map((d) => weekdayWord(d, locale)).join(' and ')}${at}`;
  }
}

/** A rule that is on, off, or one-time with its time gone, each saying when. */
export const publishesWhen = (time: string): string => `Publishes ${time}`;
export const wouldPublish = (time: string): string => `Off: would publish ${time}`;
export const wasSetFor = (time: string): string =>
  `Set for ${time.replace(/^on /, '')}, which has passed`;

const waitingWords = (changes: number): string =>
  `with the ${changes === 1 ? 'change' : `${changes} changes`} waiting`;

/** What goes and when, under it: "Next: 15 January, with the 3 changes waiting." */
export function nextPublishWords(
  rule: Pick<ItemListedRule, 'trigger' | 'stats'>,
  changes: number,
  locale?: string,
): string {
  if (rule.trigger.kind === ON_DATE)
    return changes > 0
      ? `Once, ${waitingWords(changes)} and anything else changed by then.`
      : 'Once, with everything changed by then.';
  const next = rule.stats.nextAt;
  const when = next ? `Next: ${DAY_LONG_MONTH.format(next, locale)}, ` : 'Next time ';
  return `${when}${changes > 0 ? waitingWords(changes) : 'if anything is new'}.`;
}

const sameDay = (a: number, b: number): boolean =>
  new Date(a).toDateString() === new Date(b).toDateString();

/** A moment as people say it: "today at 10:42", "yesterday at 10:42", "tomorrow at 17:00", "3 January at 10:42". */
export function momentWords(at: number, now: number, locale?: string): string {
  const time = TIME.format(at, locale);
  if (sameDay(at, now)) return `today at ${time}`;
  if (sameDay(at, now - DAY_MS)) return `yesterday at ${time}`;
  if (sameDay(at, now + DAY_MS)) return `tomorrow at ${time}`;
  return `${DAY_LONG_MONTH.format(at, locale)} at ${time}`;
}

// "The 10:42 publish" today, "Friday’s publish" this week, "The publish of 3 January" before.
function thatPublish(at: number, now: number, locale?: string): string {
  if (sameDay(at, now)) return `The ${TIME.format(at, locale)} publish`;
  if (now - at < 6 * DAY_MS) return `${WEEKDAY.format(at, locale)}’s publish`;
  return `The publish of ${DAY_LONG_MONTH.format(at, locale)}`;
}

const full = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);

/** What stopped it, in a line or two, and that nothing visitors see has changed. */
export function stoppedWords(stopped: Pick<StoppedPublish, 'message' | 'problems'>): string {
  const said = [...new Set(stopped.problems.map((p) => p.message))];
  const more = said.length - 2;
  const why = said.length ? said.slice(0, 2).map(full).join(' ') : full(stopped.message);
  return `${why}${more > 0 ? ` And ${more} more.` : ''} The live site is as it was.`;
}

/** The rule's last run, as the Audit Trail lists it, when it did nothing. */
export type Skip = { at: number; reason: string };

export type ShortcutState =
  | { kind: 'on' }
  | { kind: 'off'; title: string }
  | { kind: 'paused' | 'access' | 'stopped' | 'spent'; title: string; line: string }
  // Not on, and its one time has gone: turning it on as it is would run nothing.
  | { kind: 'lapsed'; line: string }
  // It is on, and its last time did nothing: said under when it runs.
  | { kind: 'skipped'; line: string };

/** The rule's state, the one that matters most first: nothing about the last publish is said of a rule that is off. */
export function shortcutState(
  rule: Pick<ItemListedRule, 'id' | 'enabled' | 'paused' | 'edited'>,
  facts: {
    stopped?: StoppedPublish | undefined;
    skip?: Skip | null;
    spent?: boolean;
    lapsed?: boolean;
    /** Its one time was tried and stopped, whatever has been done with the rule since. */
    stoppedThen?: StoppedPublish | undefined;
  },
  now: number,
  locale?: string,
): ShortcutState {
  if (facts.lapsed && !rule.enabled)
    return {
      kind: 'lapsed',
      line: !rule.paused
        ? facts.stoppedThen
          ? 'Its publish was stopped, so nothing was published.'
          : 'It was off, so nothing was published.'
        : isAccessPause(rule.paused.reason)
          ? `${rule.edited.by.name} can’t edit this site now, so nothing was published.`
          : 'It was paused, so nothing was published.',
    };
  if (rule.paused && isAccessPause(rule.paused.reason)) {
    const here = /this site/.test(rule.paused.reason);
    return {
      kind: 'access',
      title: here
        ? `Paused: ${rule.edited.by.name} can’t edit this site now`
        : `Paused: ${accessPauseWords(rule.paused.reason)}`,
      line: 'A rule publishes as whoever made it. Take it over and it runs as you.',
    };
  }
  if (rule.paused)
    return {
      kind: 'paused',
      title: `Paused after ${AUTOMATION_FAILURES_TO_PAUSE} failures in a row`,
      line: 'Nothing goes out by itself until you resume it.',
    };
  if (!rule.enabled) return { kind: 'off', title: 'Off. Nothing goes out by itself.' };
  if (facts.stopped && facts.stopped.ruleId === rule.id)
    return {
      kind: 'stopped',
      title: `${thatPublish(facts.stopped.at, now, locale)} was stopped`,
      line: stoppedWords(facts.stopped),
    };
  if (facts.spent || facts.skip?.reason === RUNS_USED)
    return {
      kind: 'spent',
      title: RUNS_USED,
      line: `It starts again on ${DAY_LONG_MONTH.format(firstOfNextMonth(now), locale)}. Publishing by hand still works.`,
    };
  if (facts.skip) {
    const { at, reason } = facts.skip;
    const day =
      now - at < 7 * DAY_MS && !sameDay(at, now)
        ? `Last ${WEEKDAY.format(at, locale)}`
        : sameDay(at, now)
          ? 'Today'
          : DAY_LONG_MONTH.format(at, locale);
    return {
      kind: 'skipped',
      line: full(`${day} was skipped: ${reason.charAt(0).toLowerCase()}${reason.slice(1)}`),
    };
  }
  return { kind: 'on' };
}

// The month of runs turns at midnight UTC on the first.
function firstOfNextMonth(now: number): Date {
  const d = new Date(now);
  return new Date(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 12);
}

type Until = { on: string; at: string };

/** A section's dates, as a rule that is off or lapsed says them: "14 January to 14 February". */
export const datesSpan = (
  { on, until }: { on: string; until?: Until | undefined },
  locale?: string,
): string =>
  until ? `${dayWord(on, locale)} to ${dayWord(until.on, locale)}` : `from ${dayWord(on, locale)}`;

/** A section's dates: "Shows 14 January to 14 February", what comes next, and whether both have gone. */
export function sectionDatesWords(
  trigger: { on: string; at: string; until?: Until | undefined },
  nextAt: number | null | undefined,
  now: number,
  up: boolean,
  locale?: string,
  /** It goes live by itself: nothing else of the site is published with it. */
  live = false,
): { title: string; line: string; over: boolean } {
  const { on, at, until } = trigger;
  const over = nextAt == null || nextAt < now;
  const span = datesSpan(trigger, locale);
  if (over)
    return {
      title: `Showed ${span}`,
      line: 'Those dates have passed. Set new ones to use it again.',
      over,
    };
  const moment = (day: string, time: string) =>
    `${shortDayWord(day, locale)} at ${readerClock(time, locale)}`;
  if (up && until)
    return {
      title: `Shows ${span}`,
      line: `Comes down ${moment(until.on, until.at)}. ${live ? 'Only this section changes.' : 'The site publishes then.'}`,
      over,
    };
  return {
    title: `Shows ${span}`,
    line: `Goes up ${moment(on, at)}. ${
      live ? 'Only this section goes live.' : `The site publishes ${until ? 'both times' : 'then'}.`
    }`,
    over,
  };
}

/** How long a section shows: "Showing for 31 days", or for one part of a day. */
export function showingFor(from: string, until: string): string {
  const days = Math.round((dayDate(until).getTime() - dayDate(from).getTime()) / DAY_MS);
  if (days <= 0) return 'Showing for part of a day';
  return `Showing for ${days} ${days === 1 ? 'day' : 'days'}`;
}
