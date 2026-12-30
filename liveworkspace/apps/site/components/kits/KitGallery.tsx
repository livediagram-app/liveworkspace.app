'use client';

// Choose a Kit, the wizard's first step (liveworkspace/docs/specs/010-site/site.md "Start a Project", "Choose a
// Kit"): the shared search field across the gallery, the categories as chips under it, and the cards the two leave,
// reflowing as they change (a view transition, unless motion is reduced). "/" or Cmd+K puts focus in the field,
// Down moves into the cards, Enter opens the first card, Escape clears. None left: a friendly empty state.
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import type { KitId } from '@liveworkspace/index-client';
import { ACCOUNT_BUTTON as BUTTON } from '@liveworkspace/settings-ui';
import { isComposingKey, prefersReducedMotion } from '@liveworkspace/ui';
import { SearchInput } from '@liveworkspace/ui/search-input';
import { explorerPath } from '@liveworkspace/explorer';
import { KitCards, KITS } from './KitCards';
import {
  categoryCounts,
  categoryLabel,
  filterKits,
  KIT_CATEGORY_CHOICES,
  searchWords,
  type KitCategoryChoice,
} from './kit-search';

/** A change to the gallery, the cards that stay sliding to their new places (where the browser can). */
function reflow(change: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (!doc.startViewTransition || prefersReducedMotion()) return change();
  doc.startViewTransition(() => flushSync(change));
}

export function KitGallery({
  query,
  onQuery,
  category,
  onCategory,
  onClear,
  onPick,
}: {
  query: string;
  onQuery: (query: string) => void;
  category: KitCategoryChoice;
  onCategory: (category: KitCategoryChoice) => void;
  // Clear Search: the words and the category both.
  onClear: () => void;
  onPick: (kit: KitId) => void;
}) {
  const field = useRef<HTMLDivElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  const words = searchWords(query);
  const kits = filterKits(KITS, query, category);
  const counts = categoryCounts(KITS, query);
  const focusField = () => field.current?.querySelector('input')?.focus();

  // "/" or Cmd+K (Ctrl+K) anywhere on the page puts focus in the search.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      const k = e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey);
      if (k || (e.key === '/' && !typing)) {
        e.preventDefault();
        focusField();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onFieldKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      const first = cards.current?.querySelector<HTMLButtonElement>('[data-kit]');
      if (!first) return;
      e.preventDefault();
      first.focus();
    } else if (e.key === 'Enter') {
      if (isComposingKey(e.nativeEvent)) return;
      e.preventDefault();
      if (kits[0]) onPick(kits[0].id);
    } else if (e.key === 'Escape' && query && !isComposingKey(e.nativeEvent)) {
      e.preventDefault();
      reflow(() => onQuery(''));
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div
        ref={field}
        className="[&_input]:h-12 [&_input]:rounded-xl [&_input]:text-base [&_input]:shadow-sm"
      >
        <SearchInput
          size="lg"
          value={query}
          onChange={(next) => reflow(() => onQuery(next))}
          onKeyDown={onFieldKey}
          placeholder="Search Kits"
          ariaLabel="Search Kits"
          clearAriaLabel="Clear Search"
          clearDescription="Clear the kit search."
        />
      </div>
      <div
        role="radiogroup"
        aria-label="Category"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {KIT_CATEGORY_CHOICES.map((c) => {
          const on = c === category;
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={on}
              data-kit-category={c}
              onClick={() => reflow(() => onCategory(c))}
              className={`flex min-h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors duration-micro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                on
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-950'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white'
              }`}
            >
              <span className="text-optical-line">{categoryLabel(c)}</span>
              <span
                className={`text-optical-line tabular-nums text-xs ${on ? 'text-white/75 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400'}`}
              >
                {counts[c]}
              </span>
            </button>
          );
        })}
      </div>
      <div ref={cards} aria-live="polite" aria-atomic="false">
        {kits.length ? (
          <KitCards kits={kits} words={words} onPick={onPick} onUp={focusField} />
        ) : (
          <div
            data-kit-empty=""
            className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center motion-safe:animate-fade-in dark:border-slate-700 dark:bg-slate-900"
          >
            <p className="text-base font-semibold text-slate-900 dark:text-white">
              No kits match “{query.trim()}”.
            </p>
            <p className="max-w-sm text-sm text-slate-600 dark:text-slate-400">
              Try another word, or start with one file and build from there.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  reflow(onClear);
                  focusField();
                }}
                className={`${BUTTON.secondary} relative min-h-11 bg-white dark:bg-slate-900 touch-target-y px-5 py-2.5`}
              >
                Clear Search
              </button>
              <a
                href={explorerPath({ kind: 'home' })}
                className={`${BUTTON.primary} relative min-h-11 touch-target-y px-5 py-2.5`}
              >
                Start Blank
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
