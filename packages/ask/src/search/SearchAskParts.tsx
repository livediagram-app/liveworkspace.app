'use client';

// What the universal search panel draws of its Ask AI mode (liveworkspace/docs/specs/020-ask/ask.md "Ask from
// Search"): the chip in the field's lead, the Ask AI row first in the results, the touch screen's toggle, and, in Ask
// AI, the answer in the results' place. Small on purpose: the answer's view loads on the first switch.
import { lazy, Suspense, type ReactNode } from 'react';
import { SparkleIcon } from '@liveworkspace/ui';
import type { SearchAskDoor } from './find';
import { useSearchAsk, type SearchAsk, type SearchAskFieldBase } from './use-search-ask';

const SearchAskAnswer = lazy(() =>
  import('./SearchAskAnswer').then((m) => ({ default: m.SearchAskAnswer })),
);

/** The field's lead: the panel's search glyph, or in Ask AI the Ask AI chip. */
export function SearchAskLead({ ask, icon }: { ask: SearchAsk; icon: ReactNode }) {
  if (ask.mode !== 'ask')
    return (
      <span aria-hidden className="text-slate-400 dark:text-slate-400">
        {icon}
      </span>
    );
  return (
    <span
      aria-hidden
      data-search-ask-chip=""
      className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-brand-100 px-2 text-xs font-semibold text-brand-900 dark:bg-brand-500/25 dark:text-brand-100"
    >
      <SparkleIcon size={12} />
      Ask AI
    </span>
  );
}

/** The first row of the results while words are typed: asks them, or says why no AI answers here. */
export function SearchAskRow({ ask, dense = false }: { ask: SearchAsk; dense?: boolean }) {
  if (!ask.rowShown) return null;
  const off = ask.unavailable !== null;
  return (
    <div
      id={ask.rowId}
      role="option"
      aria-selected={ask.rowLit}
      aria-disabled={off || undefined}
      data-search-ask-row=""
      onMouseDown={(e) => e.preventDefault()}
      onClick={off ? undefined : ask.ask}
      onMouseEnter={() => ask.lightRow(true)}
      className={`flex w-full items-center gap-2 px-3 ${dense ? 'py-1.5 text-xs' : 'min-h-8 py-1.5 text-sm'} ${
        off ? 'cursor-default' : 'cursor-pointer'
      } ${
        ask.rowLit
          ? 'bg-brand-100 text-brand-900 dark:bg-brand-500/15 dark:text-brand-100'
          : 'text-slate-700 dark:text-slate-200'
      }`}
    >
      <span
        aria-hidden
        className={`flex size-4 shrink-0 items-center justify-center ${
          off ? 'text-slate-500 dark:text-slate-400' : 'text-brand-700 dark:text-brand-300'
        }`}
      >
        <SparkleIcon size={14} />
      </span>
      {off ? (
        <span className="min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">
          {ask.unavailable}
        </span>
      ) : (
        <span className="min-w-0 flex-1 truncate">
          <span className="font-semibold">Ask AI:</span> “{ask.words}”
        </span>
      )}
      {off ? null : (
        // The key that asks, on a keyboard's screen; a touch screen has the toggle beside the field.
        <kbd className="shrink-0 rounded border border-slate-300 px-1.5 py-px font-sans text-[10px] font-medium text-slate-600 pointer-coarse:hidden dark:border-slate-600 dark:text-slate-300">
          Tab
        </kbd>
      )}
    </div>
  );
}

/** On a touch screen, beside the field: what Tab does with a keyboard. */
export function SearchAskToggle({ ask }: { ask: SearchAsk }) {
  if (!ask.on) return null;
  const pressed = ask.mode === 'ask';
  return (
    <button
      type="button"
      aria-pressed={pressed}
      data-search-ask-toggle=""
      // The field keeps the focus, so the on-screen keyboard stays up.
      onMouseDown={(e) => e.preventDefault()}
      onClick={ask.toggle}
      className={`relative touch-target hidden h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold pointer-coarse:inline-flex focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 ${
        pressed
          ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
          : 'border border-slate-300 text-slate-700 dark:border-slate-600 dark:text-slate-200'
      }`}
    >
      <SparkleIcon size={12} />
      Ask AI
    </button>
  );
}

/** In Ask AI, the answer in the results' place (its code loads now, the first time). */
export function SearchAskBody({ ask, dense = false }: { ask: SearchAsk; dense?: boolean }) {
  if (ask.mode !== 'ask') return null;
  return (
    <Suspense
      fallback={
        <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading Ask AI…
        </p>
      }
    >
      <SearchAskAnswer ask={ask} dense={dense} />
    </Suspense>
  );
}

/** The mode and everything a panel draws of it, for a panel that takes them as a view (the Explorer's,
 *  `@liveworkspace/explorer/search-panel`'s `useAsk`). */
export function useSearchAskView(door: SearchAskDoor | null, query: string, count: number) {
  const ask = useSearchAsk(door, query, count);
  return {
    mode: ask.mode,
    rowLit: ask.rowLit,
    announcement: ask.announcement,
    keyDown: ask.keyDown,
    field: (base: SearchAskFieldBase) => ask.field(base),
    lead: (icon: ReactNode) => <SearchAskLead ask={ask} icon={icon} />,
    row: ask.rowShown ? <SearchAskRow ask={ask} /> : null,
    toggle: <SearchAskToggle ask={ask} />,
    body: <SearchAskBody ask={ask} />,
  };
}
