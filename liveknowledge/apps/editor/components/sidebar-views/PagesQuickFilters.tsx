'use client';

// The Pages view's quick filters (docs/specs/030-knowledgebase/sidebar-views.md "Pages"): All, Mine, Due, Waiting,
// each but All with its count and gone at 0; All alone draws no row. They narrow the tree with the label filter.
import { HoverCard } from '@liveknowledge/ui';
import type { PagesQuick } from '@/components/page-tree/usePageTreeModel';
import type { PagesFilter } from '@/lib/knowledge/sidebar-view-store';

// Each filter but All explains itself in a hover card; All says enough by its name.
const CHIPS: { id: PagesFilter; label: string; hint: string | null }[] = [
  { id: 'all', label: 'All', hint: null },
  { id: 'mine', label: 'Mine', hint: 'Pages you own' },
  { id: 'due', label: 'Due', hint: 'Pages due for review' },
  { id: 'waiting', label: 'Waiting', hint: 'Pages pending approval or with suggested edits' },
];

export function PagesQuickFilters({
  quick,
  touch = false,
  inset,
}: {
  quick: PagesQuick | undefined;
  touch?: boolean;
  inset: string;
}) {
  if (!quick) return null;
  const shown = CHIPS.filter((c) => c.id === 'all' || quick.counts[c.id] > 0);
  if (shown.length < 2) return null;
  return (
    <div
      role="radiogroup"
      aria-label="Show pages"
      data-pages-quick-filters=""
      className={`flex flex-wrap gap-1 pb-1.5 ${inset}`}
    >
      {shown.map((chip) => {
        const on = quick.filter === chip.id;
        const count = chip.id === 'all' ? null : quick.counts[chip.id];
        const button = (
          <button
            key={chip.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => quick.onFilter(on && chip.id !== 'all' ? 'all' : chip.id)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full border font-medium motion-safe:transition-colors motion-safe:duration-micro focus-visible:outline-2 focus-visible:outline-brand-600 ${
              touch ? 'h-9 px-3.5 text-[13px]' : 'h-6 px-2.5 text-xs'
            } ${
              on
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-slate-100'
            }`}
          >
            <span className="text-optical-line">{chip.label}</span>
            {count !== null ? (
              <span
                className={`tabular-nums ${on ? 'text-white/70 dark:text-slate-900/60' : 'text-slate-500 dark:text-slate-400'}`}
              >
                {count}
              </span>
            ) : null}
          </button>
        );
        return chip.hint ? (
          <HoverCard key={chip.id} title={chip.label} description={chip.hint}>
            {button}
          </HoverCard>
        ) : (
          button
        );
      })}
    </div>
  );
}
