'use client';

// The Pages view's quick filters (docs/specs/030-knowledgebase/sidebar-views.md "Pages"): Due and Waiting, toggle chips
// each with its count and gone at 0; with neither, nothing is drawn. Pressing the one on turns it off. No All and no
// Mine (owner 2026-12-11, Work Tracker 1692). They narrow the tree with the label filter.
import { HoverCard } from '@liveknowledge/ui';
import type { PagesQuick } from '@/components/page-tree/usePageTreeModel';
import type { PagesFilter } from '@/lib/knowledge/sidebar-view-store';

type Chip = { id: Exclude<PagesFilter, 'all'>; label: string; hint: string };

const CHIPS: readonly Chip[] = [
  { id: 'due', label: 'Due', hint: 'Pages due for review' },
  { id: 'waiting', label: 'Waiting', hint: 'Pages pending approval or with suggested edits' },
];

/** The chips this knowledgebase draws now: those with a page to keep. */
export function quickChips(quick: PagesQuick | undefined): readonly Chip[] {
  return quick ? CHIPS.filter((c) => quick.counts[c.id] > 0) : [];
}

export function PagesQuickFilters({
  quick,
  touch = false,
  inset = '',
  inline = false,
}: {
  quick: PagesQuick | undefined;
  touch?: boolean;
  /** The row's side padding where it stands on a line of its own. */
  inset?: string;
  /** Laid in the label filter's row, at its left (under the view switch), rather than on a line of its own. */
  inline?: boolean;
}) {
  const shown = quickChips(quick);
  if (!quick || shown.length === 0) return null;
  return (
    <div
      role="group"
      aria-label="Show pages"
      data-pages-quick-filters=""
      className={`flex min-w-0 flex-wrap gap-1 ${inline ? '' : `pb-1.5 ${inset}`}`}
    >
      {shown.map((chip) => {
        const on = quick.filter === chip.id;
        const count = quick.counts[chip.id];
        return (
          <HoverCard key={chip.id} title={chip.label} description={chip.hint}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => quick.onFilter(on ? 'all' : chip.id)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full border font-medium motion-safe:transition-colors motion-safe:duration-micro focus-visible:outline-2 focus-visible:outline-brand-600 ${
                touch ? 'h-9 px-3.5 text-[13px]' : 'h-6 px-2 text-xs'
              } ${
                on
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-slate-100'
              }`}
            >
              <span className="text-optical-line">{chip.label}</span>
              <span
                className={`text-optical-line tabular-nums ${on ? 'text-white/70 dark:text-slate-900/60' : 'text-slate-500 dark:text-slate-400'}`}
              >
                {count}
              </span>
            </button>
          </HoverCard>
        );
      })}
    </div>
  );
}
