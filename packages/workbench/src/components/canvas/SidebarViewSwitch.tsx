'use client';

// The switch between a docked sidebar's views: liveknowledge's Pages and Recent (liveknowledge/docs/specs/
// 030-knowledgebase/sidebar-views.md "The switch"), livesites's Pages and Dashboard (livesites/docs/specs/040-publishing/
// site-dashboard.md "The switch"). Equal tabs on a slate track, the chosen one a white pill. A WAI-ARIA tab list with
// automatic activation: one Tab stop, Left and Right move and show, Home and End the ends.
import { useRef, type KeyboardEvent } from 'react';

export const sidebarTabId = (view: string, scope: string) => `sidebar-view-${scope}-${view}`;
export const sidebarPanelId = (view: string, scope: string) => `sidebar-panel-${scope}-${view}`;

export function SidebarViewSwitch<V extends string>({
  views,
  labels,
  view,
  onChange,
  touch = false,
  scope,
}: {
  views: readonly V[];
  labels: Readonly<Record<V, string>>;
  view: V;
  onChange: (view: V) => void;
  touch?: boolean;
  /** Tells one sidebar's tabs from another's on the page (a peek's, a sheet's), for their ids. */
  scope: string;
}) {
  const refs = useRef(new Map<V, HTMLButtonElement>());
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
      // Equal widths.
      className={`grid gap-0.5 rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-800/80 ${touch ? 'h-11' : 'h-8'}`}
      style={{ gridTemplateColumns: `repeat(${views.length}, minmax(0, 1fr))` }}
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
            id={sidebarTabId(v, scope)}
            aria-selected={chosen}
            aria-controls={sidebarPanelId(v, scope)}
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
            <span className="truncate">{labels[v]}</span>
          </button>
        );
      })}
    </div>
  );
}
