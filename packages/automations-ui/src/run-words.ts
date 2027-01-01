// The words the Rules list and the Audit Trail use for times, counts and results (liveplanner/docs/specs/026-plan/automations.md
// "The Automations screen"): "4 min ago", "Never", "38 runs", "10:42", "Yesterday", "38 ms", "1.2 s", and each
// result's pill. Pure.

import {
  clockMinutes,
  clockWords,
  type AutomationClock,
  type AutomationResult,
} from '@liveworkspace/automations';
import { formatRelativeTimeShort } from '@liveworkspace/ui';
import { DAY_MONTH, TIME } from '@liveworkspace/ui/date-format';

export const RESULT_LABELS: Readonly<Record<AutomationResult, string>> = {
  done: 'Done',
  no_match: 'No Match',
  skipped: 'Skipped',
  failed: 'Failed',
  waiting: 'Waiting',
};

// Each pill's tint: done green, no match quiet slate, skipped amber, failed red, waiting brand blue; dark mode on the
// same hues.
export const RESULT_PILL: Readonly<Record<AutomationResult, string>> = {
  done: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  no_match: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  skipped: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  failed: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  waiting: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
};

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Last Run: "Never", "Just now", "4 min ago", "Yesterday". */
export function lastRunWords(at: number | null, now: number): string {
  return at === null ? 'Never' : capitalise(formatRelativeTimeShort(Math.max(0, now - at)));
}

/** This Week: "1 run", "38 runs". */
export function runsWords(n: number): string {
  return `${n.toLocaleString('en-GB')} ${n === 1 ? 'run' : 'runs'}`;
}

/** Took: "38 ms", "1.2 s". */
export function tookWords(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** A run's When: its time today, "Yesterday", else its day ("9 Nov"). */
export function runWhen(at: number, now: number): string {
  const d = new Date(at);
  const today = new Date(now);
  if (dayKey(d) === dayKey(today))
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (dayKey(d) === dayKey(yesterday)) return 'Yesterday';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** The meter's words: "142 of 1,000". */
export function meterWords(used: number, max: number): string {
  return `${used.toLocaleString('en-GB')} of ${max.toLocaleString('en-GB')}`;
}

/** A rule's time of day in the reader's own clock: "09:00", or "9:00 AM" in the US; "Midnight" and "Noon" as a rule's
 *  words say them everywhere. */
export function readerClock(at: AutomationClock, locale?: string): string {
  const minutes = clockMinutes(at);
  if (minutes === null || minutes % 720 === 0) return clockWords(at);
  return TIME.format(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60), locale);
}

// A time rule's own line, the engine's words throughout: "Automation · Weekly on Friday at 17:00".
const TIME_LINE = 'Automation · ';
const AT = /\bat (\d{1,2}):(\d{2})\b/g;

/** A run's first line with its rule's times in the reader's clock, as the sentence has them. What a run stores reads the
 *  same for everyone; a line with somebody's name or a tab's in it is left as it is. */
export function readerTimes(line: string, locale?: string): string {
  if (!line.startsWith(TIME_LINE)) return line;
  return line.replace(
    AT,
    (_all, hours: string, minutes: string) =>
      `at ${readerClock(`${hours.padStart(2, '0')}:${minutes}`, locale)}`,
  );
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** A time rule's next moment, in this browser's time and the reader's clock: "Today 09:00" ("Today 9:00 AM" in the US),
 *  "Tomorrow 09:00", "Mon 09:00" within the week, else its day ("12 Dec 09:00"). */
export function nextRunWords(at: number, now: number, locale?: string): string {
  const d = new Date(at);
  const time = TIME.format(d, locale);
  const day = (offset: number) => {
    const x = new Date(now);
    x.setDate(x.getDate() + offset);
    return dayKey(x);
  };
  if (dayKey(d) === day(0)) return `Today ${time}`;
  if (dayKey(d) === day(1)) return `Tomorrow ${time}`;
  if (at - now < 6 * 24 * 60 * 60 * 1000) return `${WEEKDAYS[d.getDay()]!} ${time}`;
  return `${DAY_MONTH.format(d, locale)} ${time}`;
}
