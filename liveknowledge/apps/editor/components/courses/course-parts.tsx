// Small pieces the Courses view shares: a course's status pill, its progress bar and the words for a due date.
import type { CourseSummary } from '@liveknowledge/api-schema';

export type CourseStatus = 'passed' | 'overdue' | 'started' | 'not_started' | 'draft' | 'open';

export function statusOf(course: CourseSummary): CourseStatus {
  if (course.mine.passed) return 'passed';
  if (course.mine.overdue) return 'overdue';
  if (course.mine.started) return 'started';
  return 'not_started';
}

const PILL: Record<CourseStatus, { label: string; className: string }> = {
  passed: {
    label: 'Passed',
    className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200',
  },
  overdue: {
    label: 'Overdue',
    className: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200',
  },
  started: {
    label: 'In Progress',
    className: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200',
  },
  not_started: {
    label: 'Not Started',
    className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
  draft: {
    label: 'Draft',
    className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
  open: {
    label: 'Open',
    className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200',
  },
};

export function StatusPill({ status }: { status: CourseStatus }) {
  const pill = PILL[status];
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${pill.className}`}
    >
      <span className="text-optical-centre">{pill.label}</span>
    </span>
  );
}

export function ProgressBar({
  done,
  total,
  passed = false,
}: {
  done: number;
  total: number;
  passed?: boolean;
}) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <span
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-label={`${done} of ${total} pages done`}
      className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
    >
      <span
        className={`block h-full rounded-full transition-[width] duration-250 motion-reduce:transition-none ${passed ? 'bg-emerald-500' : 'bg-brand-600 dark:bg-brand-400'}`}
        style={{ width: `${pct}%` }}
      />
    </span>
  );
}

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

export function dueText(dueAt: number, now = Date.now()): string {
  return dueAt < now ? `Was due ${DAY.format(dueAt)}` : `Due ${DAY.format(dueAt)}`;
}

export const dayText = (at: number) => DAY.format(at);
