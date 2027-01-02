'use client';
// Card 3, Visits and Came From (docs/specs/040-publishing/site-dashboard.md "What it shows, in order" 3): the last 7 and 30
// days, one quiet line of 30 days with the last 7 shaded, and the websites visitors came from.
import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { HINT_CARD_SURFACE } from '@liveworkspace/ui';
import { areaPath, linePath, plot, VIEW_H, VIEW_W } from '@liveworkspace/ui/trend-line';
import type { DayVisits, SiteVisits } from '@livesites/api-schema/site-visits';
import {
  changeOnWords,
  countWords,
  dayWords,
  last30,
  numberWords,
  shareWords,
  sourcesOf,
  spanOf,
  type Source,
} from './dashboard-model';
import { Bar, CardTitle, DashCard } from './dash-ui';

export function VisitsCard({ visits }: { visits: SiteVisits }) {
  const week = spanOf(visits, 7);
  const month = spanOf(visits, 30);
  const days = useMemo(() => last30(visits), [visits]);
  return (
    <DashCard part="visits" tint="brand" className="flex flex-col p-5 @2xl:p-6">
      <CardTitle part="visits">Visits</CardTitle>
      <dl className="mt-4 grid grid-cols-2 gap-4">
        <Figure label="Last 7 Days" days={7} visits={week.visits} change={week.change} />
        <Figure label="Last 30 Days" days={30} visits={month.visits} change={month.change} />
      </dl>
      <DayLine days={days} today={visits.today} />
    </DashCard>
  );
}

function Figure({
  label,
  days,
  visits,
  change,
}: {
  label: string;
  days: number;
  visits: number;
  change: number | null;
}) {
  return (
    <div className="flex flex-col">
      <dt className="text-[13px] text-slate-600 dark:text-slate-400">{label}</dt>
      <dd className="text-[32px] font-bold leading-tight tabular-nums text-slate-900 dark:text-white">
        {numberWords(visits)}
      </dd>
      {change === null ? null : (
        <dd
          className={`text-[13px] font-medium ${
            change > 0
              ? 'text-emerald-700 dark:text-emerald-300'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {changeOnWords(change, days)}
        </dd>
      )}
    </div>
  );
}

/** One line of 30 days, the last 7 shaded. The pointer, or Left and Right once it is focused, reads a day out. */
function DayLine({ days, today }: { days: readonly DayVisits[]; today: string }) {
  const [at, setAt] = useState<number | null>(null);
  const hint = useId();
  const points = useMemo(() => {
    const values = days.map((d) => d.visits);
    return plot(values, Math.max(4, ...values));
  }, [days]);
  const weekFrom = points[days.length - 7]!.x;
  const near = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const along = (e.clientX - box.left) / Math.max(1, box.width);
    setAt(Math.max(0, Math.min(days.length - 1, Math.round(along * (days.length - 1)))));
  };
  const onKey = (e: KeyboardEvent) => {
    const from = at ?? days.length - 1;
    const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: days.length - 1 }[e.key];
    if (e.key === 'Escape') setAt(null);
    if (to === undefined) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(days.length - 1, to)));
  };
  const day = at === null ? null : days[at]!;
  const point = at === null ? null : points[at]!;
  const words = day ? `${countWords(day.visits, 'visit')}, ${countWords(day.views, 'view')}` : '';
  return (
    <div className="mt-5 flex flex-1 flex-col justify-end text-brand-700 dark:text-brand-300">
      <div
        role="group"
        tabIndex={0}
        aria-label="Visits on each of the last 30 days"
        aria-describedby={hint}
        data-day-line=""
        onPointerMove={near}
        onPointerDown={near}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={onKey}
        className="relative h-28 touch-pan-y rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-4 dark:focus-visible:ring-offset-slate-900"
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="none"
          aria-hidden
          className="absolute inset-0 size-full overflow-visible"
        >
          <rect
            x={weekFrom}
            y={0}
            width={VIEW_W - weekFrom}
            height={VIEW_H}
            fill="currentColor"
            opacity={0.07}
          />
          <path d={areaPath(points)} fill="currentColor" opacity={0.06} />
          <path
            d={linePath(points)}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {point && day ? (
          <>
            <span
              aria-hidden
              className="absolute inset-y-0 w-px bg-slate-300 dark:bg-slate-600"
              style={{ left: `${point.x}%` }}
            />
            <span
              aria-hidden
              className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-2 ring-white dark:ring-slate-900"
              style={{ left: `${point.x}%`, top: `${point.y}%` }}
            />
            <span
              aria-hidden
              data-day-read=""
              className={`pointer-events-none absolute -top-2 z-10 flex -translate-y-full flex-col px-2.5 py-1.5 text-xs whitespace-nowrap text-slate-700 dark:text-slate-200 ${HINT_CARD_SURFACE}`}
              style={point.x > 50 ? { right: `${100 - point.x}%` } : { left: `${point.x}%` }}
            >
              <span className="text-slate-500 dark:text-slate-300">{dayWords(day.day, today)}</span>
              <span className="font-semibold tabular-nums">{words}</span>
            </span>
          </>
        ) : null}
      </div>
      <div
        aria-hidden
        className="mt-2 flex justify-between text-xs text-slate-600 dark:text-slate-400"
      >
        <span>{dayWords(days[0]!.day, today)}</span>
        <span>Today</span>
      </div>
      <p id={hint} className="sr-only">
        Left and Right read each day out. The last 7 days are shaded.
      </p>
      <p className="sr-only" aria-live="polite">
        {day ? `${dayWords(day.day, today)}: ${words}` : ''}
      </p>
    </div>
  );
}

export function CameFromCard({ visits }: { visits: SiteVisits }) {
  const month = spanOf(visits, 30);
  return (
    <DashCard part="from" tint="violet" className="p-5 @2xl:p-6">
      <CardTitle part="from" aside="Last 30 days">
        Came From
      </CardTitle>
      <SourceList sources={sourcesOf(visits.from, month.visits)} className="mt-4" />
    </DashCard>
  );
}

export function SourceList({
  sources,
  className = '',
}: {
  sources: readonly Source[];
  className?: string;
}) {
  return (
    <ul className={`flex flex-col gap-3 ${className}`}>
      {sources.map((s) => (
        <li key={s.key} className="flex flex-col gap-1.5">
          <div className="flex items-baseline gap-3 text-sm">
            <span className="min-w-0 flex-1 truncate font-medium text-slate-900 dark:text-slate-100">
              {s.name}
            </span>
            <span className="tabular-nums text-slate-900 dark:text-slate-100">
              {numberWords(s.visits)}
              <span className="sr-only"> visits,</span>
            </span>
            <span className="w-9 text-right text-[13px] tabular-nums text-slate-600 dark:text-slate-400">
              {shareWords(s.share)}
            </span>
          </div>
          <Bar share={s.share} />
        </li>
      ))}
    </ul>
  );
}
