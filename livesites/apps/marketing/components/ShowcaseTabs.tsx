'use client';

import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

// The template showcase's category tabs (components/TemplateShowcase.tsx): All, then one per category, each with its
// count. The cards are the server's: every one is in the page's HTML once, marked with the shelves it sits on, and
// this only sets which shelf the grid shows (`data-showcase`, matched by the showcase's own rules). Arrow keys, Home
// and End move between the tabs, as a tab list's do.

export type ShelfTab = { id: string; name: string; count: number };

const TAB =
  'inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 motion-reduce:transition-none pointer-coarse:min-h-11';
const ON =
  'border-brand-700 bg-brand-700 text-white shadow-sm dark:border-brand-400 dark:bg-brand-400 dark:text-slate-950';
const OFF =
  'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-brand-500/60 dark:hover:text-brand-200';
const COUNT_ON = 'bg-white/20 text-white dark:bg-slate-950/15 dark:text-slate-950';
const COUNT_OFF = 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';

export function ShowcaseTabs({
  tabs,
  children,
}: {
  tabs: readonly ShelfTab[];
  children: ReactNode;
}) {
  const [active, setActive] = useState(tabs[0]?.id ?? 'all');
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex((t) => t.id === active);
    const to =
      event.key === 'ArrowRight'
        ? (at + 1) % tabs.length
        : event.key === 'ArrowLeft'
          ? (at - 1 + tabs.length) % tabs.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? tabs.length - 1
              : -1;
    if (to < 0) return;
    event.preventDefault();
    setActive(tabs[to]!.id);
    refs.current[to]?.focus();
  };

  return (
    <>
      {/* One row that scrolls sideways on a phone rather than wrapping into a ragged block. */}
      <div
        role="tablist"
        aria-label="Template categories"
        onKeyDown={move}
        className="-mx-6 mt-10 flex gap-2 overflow-x-auto px-6 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0"
      >
        {tabs.map((t, i) => {
          const on = t.id === active;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`showcase-tab-${t.id}`}
              aria-selected={on}
              aria-controls="showcase-panel"
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(t.id)}
              className={`${TAB} ${on ? ON : OFF}`}
            >
              {t.name}
              <span
                className={`rounded-full px-1.5 py-px text-xs tabular-nums ${on ? COUNT_ON : COUNT_OFF}`}
              >
                <span className="text-optical-line">{t.count}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div
        id="showcase-panel"
        role="tabpanel"
        aria-labelledby={`showcase-tab-${active}`}
        data-showcase={active}
        className="mt-8"
      >
        {children}
      </div>
    </>
  );
}
