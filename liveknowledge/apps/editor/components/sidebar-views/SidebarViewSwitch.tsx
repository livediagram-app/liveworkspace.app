'use client';

// The switch between the sidebar's views (docs/specs/030-knowledgebase/sidebar-views.md "The switch"): equal tabs on
// a slate track, the chosen one a white pill. A WAI-ARIA tab list with automatic activation: one Tab stop, Left and
// Right move and show, Home and End the ends. For You carries the count, its room kept so the label never moves.
import { useRef, type KeyboardEvent } from 'react';
import { countLabel } from '@/lib/knowledge/for-you';
import type { SidebarView } from '@/lib/knowledge/sidebar-view-store';

export const VIEW_LABEL: Record<SidebarView, string> = {
  'for-you': 'For You',
  pages: 'Pages',
  recent: 'Recent',
};

export const tabIdOf = (view: SidebarView, scope: string) => `sidebar-view-${scope}-${view}`;
export const panelIdOf = (view: SidebarView, scope: string) => `sidebar-panel-${scope}-${view}`;

/** The count's pill: white figures on brand, its width kept for two figures so 1 to 99+ never shift the label. */
export function CountPill({ count, className = '' }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    // Seen, not read: each control it sits on says the count in its own name.
    <span
      aria-hidden
      data-for-you-count=""
      className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-700 px-1 text-[10px] font-semibold leading-none tabular-nums text-white dark:bg-brand-600 ${className}`}
    >
      <span className="text-optical-centre">{countLabel(count)}</span>
    </span>
  );
}

export function SidebarViewSwitch({
  views,
  view,
  onChange,
  count,
  touch = false,
  scope,
}: {
  views: readonly SidebarView[];
  view: SidebarView;
  onChange: (view: SidebarView) => void;
  count: number;
  touch?: boolean;
  /** Tells the sidebar's tabs from the peek's and the sheet's, for their ids. */
  scope: string;
}) {
  const refs = useRef(new Map<SidebarView, HTMLButtonElement>());
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = views.indexOf(view);
    const to =
      e.key === 'ArrowRight'
        ? views[(at + 1) % views.length]
        : e.key === 'ArrowLeft'
          ? views[(at - 1 + views.length) % views.length]
          : e.key === 'Home'
            ? views[0]
            : e.key === 'End'
              ? views[views.length - 1]
              : undefined;
    if (!to) return;
    e.preventDefault();
    onChange(to);
    refs.current.get(to)?.focus();
  };
  return (
    <div
      role="tablist"
      aria-label="Sidebar view"
      data-sidebar-view-switch=""
      onKeyDown={onKeyDown}
      className={`grid gap-0.5 rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-800/80 ${touch ? 'h-11' : 'h-8'}`}
      // Equal widths while they fit; on a narrow sidebar For You keeps room for its whole name and count, and the
      // others share the rest.
      style={{
        gridTemplateColumns: views
          .map((v) =>
            v === 'for-you' && count > 0 ? 'minmax(max-content, 1fr)' : 'minmax(0, 1fr)',
          )
          .join(' '),
      }}
    >
      {views.map((v) => {
        const chosen = v === view;
        return (
          <button
            key={v}
            ref={(el) => {
              if (el) refs.current.set(v, el);
              else refs.current.delete(v);
            }}
            type="button"
            role="tab"
            id={tabIdOf(v, scope)}
            aria-selected={chosen}
            aria-controls={panelIdOf(v, scope)}
            tabIndex={chosen ? 0 : -1}
            data-sidebar-view={v}
            onClick={() => onChange(v)}
            className={`flex min-w-0 cursor-pointer items-center justify-center gap-1 rounded-md px-1.5 font-medium motion-safe:transition-[background-color,color,box-shadow] motion-safe:duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 ${
              touch ? 'text-sm' : 'text-xs'
            } ${
              chosen
                ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgb(15_23_42/0.08),0_0_0_0.5px_rgb(15_23_42/0.06)] dark:bg-slate-700 dark:text-white dark:shadow-none'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <span className="truncate">{VIEW_LABEL[v]}</span>
            {/* Its width is the same for 1 and for 99+, so a new item never shifts the label. */}
            {v === 'for-you' && count > 0 ? (
              <>
                <CountPill count={count} className="min-w-[22px]" />
                <span className="sr-only">, {count} waiting</span>
              </>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
