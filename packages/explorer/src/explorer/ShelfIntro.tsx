'use client';

// The band over Archived (one-explorer.md "Archived", Work Tracker 1492): the place's
// glyph in a soft tile, one line saying what the place is for and one on how to get something back, and on the right how
// many it holds. The Trash has a box of its own (TrashBox.tsx).

import type { ReactNode } from 'react';
import { MUTED } from '../ui/classes';
import { ArchiveIcon } from '../ui/icons';
import type { Words } from '../words';

type ShelfStat = { label: string };

function ShelfIntro({
  icon,
  title,
  description,
  stats = [],
  ...data
}: {
  icon: ReactNode;
  title: string;
  description: ReactNode;
  stats?: readonly ShelfStat[];
} & Record<`data-${string}`, string>) {
  return (
    <section
      {...data}
      aria-label={title}
      className="relative mb-5 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-white to-slate-50 p-4 shadow-sm sm:p-5 dark:border-slate-700 dark:from-slate-800 dark:via-slate-800 dark:to-slate-900"
    >
      {/* A wash of the tile's colour behind the corner, so the band reads as the place's own. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-amber-200/40 blur-3xl dark:bg-amber-400/10"
      />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <span
            aria-hidden
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/25 [&_svg]:size-5"
          >
            {icon}
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-50">{title}</h2>
            <p className={`mt-0.5 text-[13px] leading-5 ${MUTED}`}>{description}</p>
          </div>
        </div>
        {stats.length > 0 ? (
          <ul className="flex shrink-0 flex-wrap gap-1.5 sm:justify-end" data-shelf-stats="">
            {stats.map((stat) => (
              <li
                key={stat.label}
                className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/80 px-2.5 text-xs font-medium tabular-nums text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900/60 dark:text-slate-200 dark:ring-slate-600"
              >
                <span className="text-optical-line">{stat.label}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

/** Archived's band: what it is for, the way out (Bring Back), and how many it holds ("12+" while more wait). `space`:
 *  the space's name whose Archive it is; null where the reader is alone in it; left out for every space's at once. */
export function ArchivedIntro({
  words,
  count,
  more,
  space,
}: {
  words: Words;
  count: number;
  more: boolean;
  space?: string | null;
}) {
  return (
    <ShelfIntro
      data-archived-intro=""
      icon={<ArchiveIcon />}
      title="Out of the way, kept safe"
      description={`Archived ${words.lowerMany} ${
        space === undefined ? 'from every space you are in' : 'rest here'
      }, closed and out of every other list for as long as you like. ${
        space ? `Anyone in ${space} can find them, and bring` : 'Bring'
      } one back to open it again.`}
      stats={[{ label: `${count.toLocaleString()}${more ? '+' : ''} archived` }]}
    />
  );
}
