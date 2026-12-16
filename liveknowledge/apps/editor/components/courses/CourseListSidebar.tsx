'use client';

import type { ReactNode } from 'react';
import { lucideGlyph } from '@liveknowledge/ui';
import type { CourseSummary } from '@liveknowledge/api-schema';
import { lucidePencil, lucideSend, lucideTriangleAlert } from '@liveworkspace/icons/lucide';
import { dayText } from './course-parts';
import { DueIcon, Legend, isMine, isOverdue, type Filter } from './course-list-parts';

const OverdueIcon = lucideGlyph(lucideTriangleAlert, 14);
const GlanceOpenIcon = lucideGlyph(lucideSend, 14);
const GlanceDraftIcon = lucideGlyph(lucidePencil, 14);

// ---- The sidebar ----

export function AtAGlance({
  courses,
  now,
  filter,
  onFilter,
}: {
  courses: CourseSummary[];
  now: number;
  filter: Filter;
  onFilter: (f: Filter) => void;
}) {
  const open = courses.filter((c) => c.state === 'open');
  const drafts = courses.length - open.length;
  const assigned = open.reduce((n, c) => n + c.counts.assigned, 0);
  const passed = open.reduce((n, c) => n + c.counts.passed, 0);
  const going = open.reduce((n, c) => n + Math.max(0, c.counts.started - c.counts.passed), 0);
  const waiting = Math.max(0, assigned - passed - going);
  // Past its due date, everyone it is for who hasn't passed.
  const overdue = open
    .filter((c) => c.dueAt && c.dueAt < now)
    .reduce((n, c) => n + Math.max(0, c.counts.assigned - c.counts.passed), 0);
  const share = assigned ? passed / assigned : 0;
  const size = 76;
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const of = Math.max(assigned, 1);
  return (
    <section
      aria-labelledby="courses-glance"
      className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900"
    >
      <h2
        id="courses-glance"
        className="text-[14px] font-semibold text-slate-900 dark:text-slate-50"
      >
        At a Glance
      </h2>
      <div className="flex items-center gap-4">
        <span className="relative flex shrink-0 items-center justify-center">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            role="img"
            aria-label={`${Math.round(share * 100)}% passed`}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={7}
              className="stroke-slate-100 dark:stroke-slate-800"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={7}
              // At 0% a round cap still paints a dot: no cap until there is an arc.
              strokeLinecap={share > 0 ? 'round' : 'butt'}
              strokeDasharray={`${(circ * share).toFixed(1)} ${circ.toFixed(1)}`}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              className="stroke-brand-600 motion-safe:transition-[stroke-dasharray] motion-safe:duration-250 dark:stroke-brand-400"
            />
          </svg>
          <span
            aria-hidden
            className="absolute text-[17px] font-bold tabular-nums text-slate-900 dark:text-slate-50"
          >
            {Math.round(share * 100)}%
          </span>
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[15px] font-bold text-slate-900 dark:text-slate-50">
            {assigned ? `${passed} of ${assigned} passed` : 'Nobody assigned yet'}
          </span>
          <span className="text-[12.5px] leading-snug text-slate-500 dark:text-slate-400">
            {assigned
              ? `Across ${open.length} open ${open.length === 1 ? 'course' : 'courses'}`
              : 'Open a course to learners to see progress here.'}
          </span>
        </span>
      </div>
      {assigned ? (
        <div className="flex flex-col gap-2">
          <span
            aria-hidden
            className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          >
            <span
              className="h-full bg-brand-600 dark:bg-brand-400"
              style={{ width: `${(passed / of) * 100}%` }}
            />
            <span
              className="h-full bg-brand-300 dark:bg-brand-400/45"
              style={{ width: `${(going / of) * 100}%` }}
            />
          </span>
          <span className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] tabular-nums text-slate-600 dark:text-slate-300">
            <Legend className="bg-brand-600 dark:bg-brand-400">{passed} passed</Legend>
            <Legend className="bg-brand-300 dark:bg-brand-400/45">{going} in progress</Legend>
            <Legend className="bg-slate-300 dark:bg-slate-600">{waiting} not started</Legend>
          </span>
        </div>
      ) : null}
      <div className="grid grid-cols-3 gap-2">
        <GlanceTile
          icon={<GlanceOpenIcon />}
          value={open.length}
          label="Open"
          on={filter === 'open'}
          onClick={() => onFilter(filter === 'open' ? 'all' : 'open')}
        />
        <GlanceTile
          icon={<GlanceDraftIcon />}
          value={drafts}
          label={drafts === 1 ? 'Draft' : 'Drafts'}
          on={filter === 'draft'}
          onClick={() => onFilter(filter === 'draft' ? 'all' : 'draft')}
        />
        <GlanceTile
          icon={<OverdueIcon />}
          value={overdue}
          label="Overdue"
          warn={overdue > 0}
          on={filter === 'overdue'}
          onClick={() => onFilter(filter === 'overdue' ? 'all' : 'overdue')}
        />
      </div>
    </section>
  );
}

/** One of At a Glance's three counts; pressed, it filters the shelf to them (and again, back to All). */
function GlanceTile({
  icon,
  value,
  label,
  warn = false,
  on,
  onClick,
}: {
  icon: ReactNode;
  value: number;
  label: string;
  warn?: boolean;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${value} ${label}: show them`}
      onClick={onClick}
      className={`flex flex-col items-start gap-1 rounded-xl border px-2.5 py-2 text-left motion-safe:transition-colors motion-safe:duration-micro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
        on
          ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/15'
          : warn
            ? 'border-amber-200 bg-amber-50 hover:border-amber-300 dark:border-amber-400/25 dark:bg-amber-400/10 dark:hover:border-amber-400/45'
            : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-700/70 dark:bg-slate-800/50 dark:hover:border-slate-600'
      }`}
    >
      <span
        className={
          warn ? 'text-amber-600 dark:text-amber-300' : 'text-brand-700 dark:text-brand-300'
        }
      >
        {icon}
      </span>
      <span className="text-[18px] leading-none font-bold tabular-nums text-slate-900 dark:text-slate-50">
        {value}
      </span>
      <span className="text-[11.5px] text-slate-500 dark:text-slate-400">{label}</span>
    </button>
  );
}

export function YourLearning({ courses, now }: { courses: CourseSummary[]; now: number }) {
  const passed = courses.filter((c) => c.mine.passed).length;
  const size = 64;
  const r = (size - 6) / 2;
  const circ = 2 * Math.PI * r;
  const share = courses.length ? passed / courses.length : 0;
  // What is next of mine: by due date, the undated last.
  const next = courses
    .filter((c) => !c.mine.passed && isMine(c))
    .sort((a, b) => (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity))
    .slice(0, 3);
  return (
    <section
      aria-labelledby="courses-yours"
      className="flex flex-col gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900"
    >
      <h2
        id="courses-yours"
        className="text-[14px] font-semibold text-slate-900 dark:text-slate-50"
      >
        Your Learning
      </h2>
      <div className="flex items-center gap-3.5">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${passed} of ${courses.length} courses passed`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={5}
            className="stroke-slate-100 dark:stroke-slate-800"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={`${(circ * share).toFixed(1)} ${circ.toFixed(1)}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            className="stroke-brand-600 dark:stroke-brand-400"
          />
        </svg>
        <span className="flex flex-col gap-0.5">
          <span className="text-[22px] leading-tight font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {passed} of {courses.length}
          </span>
          <span className="text-[12.5px] text-slate-500 dark:text-slate-400">courses passed</span>
        </span>
      </div>
      {next.length ? (
        <ul className="flex flex-col gap-2 text-[12.5px] text-slate-700 dark:text-slate-300">
          {next.map((c) => {
            const late = isOverdue(c, now);
            return (
              <li key={c.id} className="flex items-center gap-2">
                <span className={late ? 'text-amber-600 dark:text-amber-300' : 'text-slate-400'}>
                  {late ? <OverdueIcon /> : <DueIcon />}
                </span>
                <span className="min-w-0 flex-1 truncate">{c.title}</span>
                <span
                  className={
                    late
                      ? 'font-semibold text-amber-700 dark:text-amber-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {late ? 'Overdue' : c.dueAt ? dayText(c.dueAt) : 'No date'}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
