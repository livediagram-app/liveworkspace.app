'use client';

// How a course reads in a space's Courses tab: its state, dates and audience in words, its pill, row line and tile,
// and the classes the tab's parts share.

import { courseTintOf } from '@liveworkspace/ui/course-tint';
import { DAY_MONTH, DAY_MONTH_YEAR } from '@liveworkspace/ui/date-format';
import type { ReactNode } from 'react';
import type { SpaceCourse, SpaceCourseCounts } from '@liveworkspace/index-client';
import { MUTED } from '../../ui/classes';
import { CheckIcon, GraduationCapIcon } from '../../ui/icons';

// ---------- How a course reads ----------

/** A course's tint, the same for it wherever it shows: one of six, by its id. */
export const keyOf = (c: SpaceCourse) => `${c.item.id}:${c.course}`;

export type Status = 'none' | 'started' | 'overdue' | 'passed';

/** The reader's own state in a course of theirs. */
export function statusOf(c: SpaceCourse, now: number): Status | null {
  const m = c.mine;
  if (!m) return null;
  if (m.passedAt !== undefined) return 'passed';
  if (c.dueAt !== undefined && c.dueAt < now) return 'overdue';
  return m.startedAt !== undefined || m.done > 0 ? 'started' : 'none';
}

/** "3 Nov", with the year when it is not this one, in the reader's locale (one-explorer.md "Dates"). */
export function shortDate(at: number, now: number, locale?: string): string {
  const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  return (sameYear ? DAY_MONTH : DAY_MONTH_YEAR).format(at, locale);
}

export const share = (c: SpaceCourseCounts) =>
  c.assigned > 0 ? Math.round((c.passed / c.assigned) * 100) : 0;

export function audienceWords(c: SpaceCourse, spaceName: string): string {
  if (c.audience === 'organisation') return 'The Whole Organisation';
  if (c.audience === 'everyone')
    return spaceName ? `Everyone in ${spaceName}` : 'Everyone in the Team';
  // How many it names is the admins' alone (the index gives it them); anyone else is told it was chosen people.
  if (c.people === undefined) return 'Chosen People';
  return c.people === 1 ? '1 person' : `${c.people} people`;
}

const PILL =
  'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold ring-1';
export const PILLS: Record<Status | 'theirs', string> = {
  none: `${PILL} bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-700/60 dark:text-slate-200 dark:ring-slate-600`,
  started: `${PILL} bg-brand-50 text-brand-800 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/40`,
  overdue: `${PILL} bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/40`,
  passed: `${PILL} bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-500/40`,
  theirs: `${PILL} bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-700/60 dark:text-slate-300 dark:ring-slate-600`,
};

export function StatePill({ c, now }: { c: SpaceCourse; now: number }) {
  const s = statusOf(c, now);
  if (!s) return <span className={PILLS.theirs}>Not Assigned to You</span>;
  const m = c.mine!;
  const words = {
    none: 'Not Started',
    started: `In Progress · ${m.done} of ${m.total}`,
    overdue: `Overdue · ${m.done} of ${m.total}`,
    passed: 'Passed',
  }[s];
  return (
    <span className={PILLS[s]}>
      {s === 'passed' ? <CheckIcon size={11} /> : null}
      {words}
    </span>
  );
}

/** The row's line under the name: the reader's state in words and colour (or the space's, to an organisation), then
 *  when it is due. */
export function RowLine({
  c,
  now,
  organisation,
}: {
  c: SpaceCourse;
  now: number;
  organisation: boolean;
}) {
  const s = statusOf(c, now);
  let state: ReactNode;
  if (organisation && c.counts) {
    state = c.counts.overdue ? (
      <span className="font-semibold text-amber-700 dark:text-amber-300">
        {c.counts.overdue} overdue
      </span>
    ) : (
      <span className={MUTED}>
        {c.counts.passed} of {c.counts.assigned} passed
      </span>
    );
  } else if (!s) state = <span className={MUTED}>Not assigned to you</span>;
  else
    state = {
      none: <span className={MUTED}>Not started</span>,
      started: (
        <span className="font-semibold text-brand-700 dark:text-brand-300">
          {c.mine!.done} of {c.mine!.total} pages
        </span>
      ),
      overdue: <span className="font-semibold text-amber-700 dark:text-amber-300">Overdue</span>,
      passed: (
        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckIcon size={11} />
          Passed
        </span>
      ),
    }[s];
  const due =
    c.dueAt === undefined
      ? 'no due date'
      : c.dueAt < now && s !== 'passed'
        ? `was due ${shortDate(c.dueAt, now)}`
        : `due ${shortDate(c.dueAt, now)}`;
  return (
    <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[12px]">
      {state}
      <span className={`truncate ${MUTED}`}>· {due}</span>
    </span>
  );
}

export function Tile({ c, size = 38 }: { c: SpaceCourse; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200/70 dark:border-slate-700 ${courseTintOf(c.course).tile}`}
    >
      <GraduationCapIcon size={Math.round(size * 0.48)} />
    </span>
  );
}

export const SECONDARY =
  'inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800 shadow-sm transition-colors duration-micro hover:bg-slate-50 motion-reduce:transition-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700';
export const CAP =
  'text-[11.5px] font-semibold uppercase tracking-[0.04em] text-slate-500 dark:text-slate-400';
