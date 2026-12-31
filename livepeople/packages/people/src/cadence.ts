// When the next catchup is due, and when to nudge (livepeople/docs/specs/006-person/cadence.md).
import { addDays, addMonths, daysBetween } from './dates';

export const RHYTHMS = ['none', 'weekly', 'fortnightly', 'monthly'] as const;
export type Rhythm = (typeof RHYTHMS)[number];

export type Nudge = { mode: 'usual' } | { mode: 'days'; days: number } | { mode: 'off' };

export type CadenceInput = {
  rhythm: Rhythm;
  nudge: Nudge;
  addedOn: string;
  /** The day of every catchup, in any order. */
  catchups: readonly string[];
  today: string;
};

export type CatchupStatus = {
  last: string | null;
  due: string | null;
  overdue: boolean;
  /** The first day a nudge may go out, or null for never. */
  nudgeOn: string | null;
};

const GRACE_DAYS = { weekly: 2, fortnightly: 3, monthly: 7 } as const;
const GAPS_READ = 5;
const CATCHUPS_FOR_A_USUAL_GAP = 3;

function nextAfter(day: string, rhythm: Exclude<Rhythm, 'none'>): string {
  if (rhythm === 'monthly') return addMonths(day, 1);
  return addDays(day, rhythm === 'weekly' ? 7 : 14);
}

/** The median of the last five gaps between catchups, or null before there are three catchups. */
function usualGap(days: readonly string[]): number | null {
  if (days.length < CATCHUPS_FOR_A_USUAL_GAP) return null;
  const gaps = days.slice(1).map((day, i) => daysBetween(days[i]!, day));
  const read = gaps.slice(-GAPS_READ).sort((a, b) => a - b);
  const mid = Math.floor(read.length / 2);
  return read.length % 2 ? read[mid]! : Math.round((read[mid - 1]! + read[mid]!) / 2);
}

export function catchupStatus(input: CadenceInput): CatchupStatus {
  const { rhythm, nudge, addedOn, today } = input;
  // One a day, and none dated ahead: a catchup planned for later hasn't happened.
  const days = [...new Set(input.catchups)].filter((day) => day <= today).sort();
  const last = days.at(-1) ?? null;
  const from = last ?? addedOn;
  const due = rhythm === 'none' ? null : nextAfter(from, rhythm);

  let nudgeOn: string | null = null;
  if (nudge.mode === 'days') nudgeOn = addDays(from, nudge.days);
  else if (nudge.mode === 'usual') {
    // The day after: a nudge is for longer than usual, not for as long as usual.
    if (due && rhythm !== 'none') nudgeOn = addDays(due, GRACE_DAYS[rhythm] + 1);
    else {
      const gap = usualGap(days);
      if (gap !== null) nudgeOn = addDays(from, gap + 1);
    }
  }
  return { last, due, overdue: due !== null && today > due, nudgeOn };
}
