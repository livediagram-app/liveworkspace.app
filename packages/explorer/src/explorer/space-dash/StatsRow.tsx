'use client';

// The stats over a space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard"): Files,
// Changed This Week, a team's People and the Trash (Work Tracker 1687), each a real number (a card whose number isn't known is left
// out, never guessed) and each a link to the tab that holds it. Numbers are tabular, so a row of them reads level.

import type { ExplorerView } from '../../views';
import { DashLink } from './DashLink';
import { DASH_CARD, STAT_CELL, statsGrid } from './DashCard';
import { StatSkeleton } from './DashSkeleton';

export type Stat = {
  id: 'files' | 'changed' | 'people' | 'trash';
  label: string;
  /** The number, as the card writes it; null while it loads. */
  value: string | null;
  /** The line under it ("+12 this week"); `good` draws it green (something grew), `soon` amber (the Trash's items
   *  leaving soon). */
  line: string | null;
  good?: boolean;
  soon?: boolean;
  to: ExplorerView;
};

export function StatsRow({ stats }: { stats: readonly Stat[] }) {
  return (
    <div className={statsGrid(stats.length)} data-space-dash-stats="">
      {stats.map((stat) =>
        stat.value === null ? (
          <StatSkeleton key={stat.id} />
        ) : (
          <DashLink
            key={stat.id}
            view={stat.to}
            pick="Dashboard.Stat"
            label={`${stat.label}: ${stat.value}${stat.line ? `, ${stat.line}` : ''}`}
            className={`${DASH_CARD} ${STAT_CELL} !gap-0.5 !py-3.5 transition duration-micro hover:border-slate-300 hover:shadow-sm active:bg-slate-50 dark:hover:border-slate-600 dark:active:bg-slate-700/60`}
          >
            <span
              data-space-dash-stat={stat.id}
              className="text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              {stat.label}
            </span>
            <span className="text-2xl font-bold leading-8 tracking-[-0.02em] tabular-nums text-slate-900 dark:text-slate-100">
              {stat.value}
            </span>
            <span
              className={`min-h-4 truncate text-xs leading-4 ${
                stat.good
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : stat.soon
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {stat.line ?? ''}
            </span>
          </DashLink>
        ),
      )}
    </div>
  );
}
