'use client';

// The stats over a space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard"): Files,
// Changed This Week, a team's People and the Trash (Work Tracker 1687), each a real number (a card whose number isn't known is left
// out, never guessed) and each a link to the tab that holds it (the Trash's only while it holds something). Numbers are tabular, so a row of them reads level.

import type { ReactNode } from 'react';
import { firstCharacter } from '@liveworkspace/model-core/text-cut';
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
  /** The tab that holds it; none: a plain stat, not a link (an empty Trash, whose tab is hidden). */
  to?: ExplorerView;
  /** Its picture beside the number (owner, 2026-12-12: the stats as visualisations). */
  viz?: StatViz;
};

/** A stat's picture: a ring of a share (new this week of all files, changed this week of all files, the Trash's
 *  soonest leaving), or the faces of a team's people with who is editing now. */
export type StatViz =
  | { kind: 'ring'; share: number; caption: string }
  | { kind: 'faces'; faces: { name: string; fill: string; live: boolean }[]; more: number };

/** Each stat's colour: its tile, its ring and its wash. */
const TONES: Record<Stat['id'], { ring: string; wash: string; track: string }> = {
  files: {
    ring: 'text-emerald-500 dark:text-emerald-400',
    wash: 'from-emerald-50/80 dark:from-emerald-500/10',
    track: 'text-emerald-100 dark:text-emerald-500/15',
  },
  changed: {
    ring: 'text-brand-500 dark:text-brand-400',
    wash: 'from-brand-50/80 dark:from-brand-500/10',
    track: 'text-brand-100 dark:text-brand-500/15',
  },
  people: {
    ring: 'text-sky-500 dark:text-sky-400',
    wash: 'from-sky-50/80 dark:from-sky-500/10',
    track: 'text-sky-100 dark:text-sky-500/15',
  },
  trash: {
    ring: 'text-amber-500 dark:text-amber-400',
    wash: 'from-amber-50/80 dark:from-amber-500/10',
    track: 'text-amber-100 dark:text-amber-500/15',
  },
};

export function StatsRow({ stats }: { stats: readonly Stat[] }) {
  return (
    <div className={statsGrid(stats.length)} data-space-dash-stats="">
      {stats.map((stat) =>
        stat.value === null ? (
          <StatSkeleton key={stat.id} />
        ) : (
          <StatCell key={stat.id} stat={stat}>
            <span
              aria-hidden
              className={`pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br to-transparent to-60% ${TONES[stat.id].wash}`}
            />
            {stat.viz ? (
              <span aria-hidden className="absolute right-3.5 top-1/2 -translate-y-1/2">
                <Viz viz={stat.viz} id={stat.id} />
              </span>
            ) : null}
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
              className={`line-clamp-2 min-h-4 text-xs leading-4 ${
                stat.good
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : stat.soon
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {stat.line ?? ''}
            </span>
          </StatCell>
        ),
      )}
    </div>
  );
}

const STAT_BOX = `${DASH_CARD} ${STAT_CELL} relative isolate overflow-hidden !gap-0.5 !py-4`;

/** A ring of a share, its figure in the middle, or a team's faces. */
function Viz({ viz, id }: { viz: StatViz; id: Stat['id'] }) {
  if (viz.kind === 'faces') {
    return (
      <span className="flex items-center">
        {viz.faces.map((f, i) => (
          <span
            key={`${f.name}-${i}`}
            className="relative -ml-2 inline-flex size-8 items-center justify-center rounded-full text-[10.5px] font-bold text-white ring-2 ring-white first:ml-0 dark:ring-slate-800"
            style={{ backgroundColor: f.fill }}
          >
            <span className="text-optical-centre">{initials(f.name)}</span>
            {f.live ? (
              <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white motion-safe:animate-pulse dark:ring-slate-800" />
            ) : null}
          </span>
        ))}
        {viz.more > 0 ? (
          <span className="-ml-2 inline-flex size-8 items-center justify-center rounded-full bg-slate-100 text-[10.5px] font-semibold tabular-nums text-slate-600 ring-2 ring-white dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-800">
            <span className="text-optical-centre">+{viz.more}</span>
          </span>
        ) : null}
      </span>
    );
  }
  const r = 20;
  const c = 2 * Math.PI * r;
  const share = Math.max(0, Math.min(1, viz.share));
  return (
    <span className="relative inline-flex size-14 items-center justify-center">
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          className={TONES[id].track}
        />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${share * c} ${c}`}
          className={`${TONES[id].ring} transition-[stroke-dasharray] duration-700 ease-out`}
        />
      </svg>
      <span className="text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
        {viz.caption}
      </span>
    </span>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (
    (
      firstCharacter(parts[0] ?? '') + (parts.length > 1 ? firstCharacter(parts.at(-1)!) : '')
    ).toUpperCase() || '?'
  );
}

/** A stat's card: a link to its tab, or, with nowhere to go, the same card plain. */
function StatCell({ stat, children }: { stat: Stat; children: ReactNode }) {
  const label = `${stat.label}: ${stat.value}${stat.line ? `, ${stat.line}` : ''}`;
  // Room for the picture only where there is one: a narrow cell keeps its line whole.
  const box = stat.viz ? `${STAT_BOX} pr-24` : STAT_BOX;
  if (!stat.to)
    return (
      <div role="group" aria-label={label} data-space-dash-plain-stat={stat.id} className={box}>
        {children}
      </div>
    );
  return (
    <DashLink
      view={stat.to}
      pick="Dashboard.Stat"
      label={label}
      className={`${box} transition duration-micro hover:border-slate-300 hover:shadow-sm active:bg-slate-50 dark:hover:border-slate-600 dark:active:bg-slate-700/60`}
    >
      {children}
    </DashLink>
  );
}
