'use client';

// A course's progress in a space's Courses tab: the space's ring and four figures, with Results, and an
// organisation's team by team.

import type { SpaceCourse, SpaceCourseCounts } from '@liveworkspace/index-client';
import { firstCharacter } from '@liveworkspace/model-core/text-cut';
import { FOCUS_RING, MUTED } from '../../ui/classes';
import { lucide } from '../../ui/icons';
import { useExplorer } from '../context';
import { CAP, SECONDARY, share } from './course-bits';

const ChartIcon = lucide(<path d="M3 3v16a2 2 0 0 0 2 2h16M18 17V9M13 17V5M8 17v-3" />, 14);

const SEGMENTS = [
  ['passed', 'Passed', 'bg-emerald-500', 'stroke-emerald-500'],
  ['inProgress', 'In Progress', 'bg-sky-500', 'stroke-sky-500'],
  ['overdue', 'Overdue', 'bg-amber-500', 'stroke-amber-500'],
  [
    'notStarted',
    'Not Started',
    'bg-slate-300 dark:bg-slate-600',
    'stroke-slate-300 dark:stroke-slate-600',
  ],
] as const;

/** The space's progress on the course: a ring and four figures, with Results. */
export function Progress({
  counts,
  label,
  resultsHref,
}: {
  counts: SpaceCourseCounts;
  label: string;
  resultsHref: string;
}) {
  const { Link, onWorkspace } = useExplorer();
  return (
    <section
      aria-label={`${label}’s progress`}
      className="flex flex-col gap-3 border-t border-slate-200 pt-5 dark:border-slate-700"
    >
      <div className="flex items-center justify-between gap-3">
        <span className={CAP}>{label}</span>
        <Link
          href={resultsHref}
          className={`${SECONDARY} ${FOCUS_RING}`}
          onClick={() => onWorkspace?.('Courses.Results')}
        >
          <ChartIcon />
          Results
        </Link>
      </div>
      <div className="flex flex-col gap-4 @md:flex-row @md:items-center @md:gap-5">
        <Ring counts={counts} />
        <div className="grid flex-1 grid-cols-2 gap-2">
          {SEGMENTS.map(([k, words, dot]) => {
            const n = counts[k];
            return (
              <div
                key={k}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900/40"
              >
                <i aria-hidden className={`size-2.5 shrink-0 rounded-[3px] ${dot}`} />
                <span
                  className={`text-xl font-bold tabular-nums ${
                    k === 'overdue' && n > 0
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {n}
                </span>
                <span className={`text-[12.5px] ${MUTED}`}>{words.toLowerCase()}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Ring({ counts, size = 116 }: { counts: SpaceCourseCounts; size?: number }) {
  const sw = 13;
  const r = (size - sw) / 2;
  const len = 2 * Math.PI * r;
  const total = Math.max(1, counts.assigned);
  const pct = share(counts);
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${pct}% passed: ${counts.passed} passed, ${counts.inProgress} in progress, ${counts.overdue} overdue, ${counts.notStarted} not started, of ${counts.assigned}`}
      className="shrink-0 self-center"
    >
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={sw}
          className="stroke-slate-100 dark:stroke-slate-700"
        />
        {SEGMENTS.slice(0, 3).map(([k, , , stroke], i) => {
          const part = (counts[k] / total) * len;
          // Each arc starts where the ones before it end.
          const offset = SEGMENTS.slice(0, i).reduce(
            (sum, [p]) => sum + (counts[p] / total) * len,
            0,
          );
          return part > 0 ? (
            <circle
              key={k}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={sw}
              strokeDasharray={`${part} ${len - part}`}
              strokeDashoffset={-offset}
              className={stroke}
            />
          ) : null;
        })}
      </g>
      <text
        x="50%"
        y="47%"
        textAnchor="middle"
        className="fill-slate-900 text-[22px] font-bold dark:fill-white"
      >
        {pct}%
      </text>
      <text
        x="50%"
        y="64%"
        textAnchor="middle"
        className="fill-slate-500 text-[11px] dark:fill-slate-400"
      >
        passed
      </text>
    </svg>
  );
}

const TEAM_TILES = [
  'bg-sky-600',
  'bg-violet-600',
  'bg-amber-600',
  'bg-emerald-600',
  'bg-rose-600',
  'bg-teal-600',
] as const;

/** An organisation's course, team by team: each team's people, a bar, the share passed, and what is left. */
export function ByTeam({ teams }: { teams: NonNullable<SpaceCourse['teams']> }) {
  const ranked = [...teams].sort((a, b) => b.overdue - a.overdue || share(a) - share(b));
  return (
    <section
      aria-label="By team"
      className="flex flex-col gap-2 border-t border-slate-200 pt-5 dark:border-slate-700"
    >
      <span className={CAP}>By Team</span>
      <ul className="m-0 flex list-none flex-col p-0">
        {ranked.map((t, i) => {
          const pct = share(t);
          const initials = t.name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => firstCharacter(w).toUpperCase())
            .join('');
          const left = t.overdue
            ? `${t.overdue} overdue`
            : t.notStarted
              ? `${t.notStarted} not started`
              : t.inProgress
                ? `${t.inProgress} in progress`
                : t.assigned
                  ? 'All passed'
                  : 'No one yet';
          return (
            <li
              key={t.id}
              className={`grid grid-cols-[1.75rem_minmax(0,1fr)_3rem] items-center gap-3 py-2.5 @3xl:grid-cols-[1.75rem_10rem_minmax(0,1fr)_3.5rem_7.5rem] ${
                i ? 'border-t border-slate-100 dark:border-slate-700/70' : ''
              }`}
            >
              <span
                aria-hidden
                className={`inline-flex size-7 items-center justify-center rounded-lg text-[10px] font-bold text-white ${
                  TEAM_TILES[i % TEAM_TILES.length]
                }`}
              >
                {initials}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                  {t.name}
                </span>
                <span className={`text-[12px] ${MUTED}`}>
                  {t.assigned === 1 ? '1 person' : `${t.assigned} people`}
                </span>
                <span className="mt-1.5 @3xl:hidden">
                  <Bar counts={t} />
                </span>
              </span>
              <span className="@max-[48rem]:hidden max-sm:hidden">
                <Bar counts={t} />
              </span>
              <span className="text-right text-[14px] font-bold tabular-nums text-slate-900 dark:text-white">
                {pct}%
              </span>
              <span
                className={`text-right text-[12.5px] @max-[48rem]:hidden max-sm:hidden ${
                  t.overdue ? 'font-semibold text-amber-700 dark:text-amber-300' : MUTED
                }`}
              >
                {left}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Bar({ counts }: { counts: SpaceCourseCounts }) {
  const total = Math.max(1, counts.assigned);
  return (
    <span
      role="img"
      aria-label={`${counts.passed} passed, ${counts.inProgress} in progress, ${counts.overdue} overdue, ${counts.notStarted} not started, of ${counts.assigned}`}
      className="flex h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"
    >
      {SEGMENTS.slice(0, 3).map(([k, , dot]) =>
        counts[k] > 0 ? (
          <span key={k} className={dot} style={{ width: `${(counts[k] / total) * 100}%` }} />
        ) : null,
      )}
    </span>
  );
}
