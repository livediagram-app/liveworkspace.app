'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CountBadge, NoMatches } from '@liveworkspace/ui';
import { SearchInput } from '../primitives/SearchInput';
import type { BrowserCategory } from './palette-tools-nav';

// The category browse as a two-pane picker (docs/specs/007-editor/toolbar-layout.md "The category bar"), for the
// category bar's flyouts (Icons, Stickers, Technology, Session): the groups down a rail on the left, each its glyph,
// name and count, and the open group's entries on the right under its name. One search across the top cuts across
// every group, as the drill-in browse's does. Nothing to drill into or back out of: every group is one press away,
// and the one open is always in view. The panes keep one height, so switching group never moves the flyout; a browse
// of one group (a Shapes side) hugs its entries instead.

export function PaletteCategoryRail<T>({
  categories,
  openId,
  onOpen,
  renderItems,
  query,
  onQueryChange,
  matches,
  search,
  things,
  loading,
  loadingMessage,
  searchAccessory,
  itemsFooter,
  matchGroups,
  tall = false,
}: {
  categories: BrowserCategory<T>[];
  // The open group, or null for the first.
  openId: string | null;
  onOpen: (id: string) => void;
  renderItems: (items: T[]) => ReactNode;
  query: string;
  onQueryChange: (next: string) => void;
  // The search's hits, or null with no query.
  matches: T[] | null;
  search: {
    placeholder: string;
    ariaLabel: string;
    clearAriaLabel: string;
    clearDescription: string;
  };
  things: string;
  loading: boolean;
  loadingMessage: string;
  // A control beside the search box (the Icons category's Icons | Stickers switch).
  searchAccessory?: ReactNode;
  // A row pinned to the bottom of the right pane, under its scrolling entries (the Icons category's Drop as Shape).
  itemsFooter?: ReactNode;
  // The labelled groups a search's hits come in, for a host that shows them so (the Icons category's Icons, Tech,
  // Brands and Stickers). While a search is typed the rail lists these instead of the browse groups, each a jump to
  // its group in the results (the element marked `data-result-group="<id>"`), so the rail matches what is shown.
  matchGroups?: (matches: T[]) => { id: string; label: string; count: number }[];
  // A taller pane, for entries bigger than a glyph (the Diagrams gallery's preview cards, two rows of which fit
  // without a scroll). The Icons and Technology catalogues keep the standard height.
  tall?: boolean;
}) {
  const open = categories.find((c) => c.id === openId) ?? categories[0] ?? null;
  // One group: shown without the rail (below). None (a catalogue chunk in flight) keeps the rail's frame.
  const sole = categories.length === 1;
  const paneRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  // On a phone the groups are a sideways row of chips (livediagram/docs/specs/010-palette/palette-category-browse.md
  // "Two panes"): keep the open one in view, as the flyout reopens on the group it was left on. Only the row's own
  // scroll moves, never the page's; on the rail (nothing to scroll sideways) it does nothing.
  const shownId = open?.id;
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    const chip = nav.querySelector<HTMLElement>('[aria-current="true"]');
    if (!chip) return;
    const left = chip.offsetLeft - nav.offsetLeft;
    if (left < nav.scrollLeft || left + chip.offsetWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollLeft = Math.max(0, left - 8);
    }
  }, [shownId]);
  const headerRef = useRef<HTMLDivElement>(null);
  // A new group in place of the one shown (a Shapes side turned) starts at its top.
  useLayoutEffect(() => {
    if (paneRef.current) paneRef.current.scrollTop = 0;
  }, [shownId]);
  // A browse of one group hugs what it shows (docs/specs/008-canvas/canvas-and-palette.md "Shapes category"): the pane
  // takes its entries' height, between a floor and the catalogue's cap, and scrolls past the cap. The height is the
  // entries' measured one, so a change of side or search eases the pane to its new height (CSS caps and floors it);
  // the search row above never moves. Before the first measure the pane is its content's own height, so nothing jumps.
  const contentRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!sole || !el || typeof ResizeObserver === 'undefined') return;
    const measure = () => setFit(el.offsetHeight);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [sole]);
  const resultGroups = matches && matches.length > 0 && matchGroups ? matchGroups(matches) : null;
  // A result group's link scrolls the results to it, under the pane's sticky heading; the search stays.
  const jump = (id: string) => {
    const pane = paneRef.current;
    const group = pane?.querySelector<HTMLElement>(`[data-result-group="${id}"]`);
    if (!pane || !group) return;
    const under = headerRef.current?.offsetHeight ?? 0;
    pane.scrollTop += group.getBoundingClientRect().top - pane.getBoundingClientRect().top - under;
  };
  const choose = (id: string) => {
    if (query) onQueryChange('');
    onOpen(id);
    if (paneRef.current) paneRef.current.scrollTop = 0;
  };
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5 max-sm:flex-wrap dark:border-slate-800">
        <SearchInput
          value={query}
          onChange={onQueryChange}
          placeholder={search.placeholder}
          ariaLabel={search.ariaLabel}
          clearAriaLabel={search.clearAriaLabel}
          clearDescription={search.clearDescription}
        />
        {searchAccessory}
      </div>
      {/* A rail beside the entries; on a phone, a row of chips over them, so the entries take the full width. A browse
          of one group (a Shapes side) has nothing to pick between: no rail, its entries the full width, in a pane that
          hugs them (contentRef above), as a few dozen tiles need less room than a catalogue. */}
      <div
        data-rail-pane={sole ? 'fit' : 'fixed'}
        style={sole && fit !== null ? { height: fit } : undefined}
        className={`flex ${
          sole
            ? 'max-h-[min(272px,calc(100dvh-20rem))] min-h-[120px] transition-[height] duration-short ease-out motion-reduce:transition-none'
            : tall
              ? // The flyout's cap (100dvh less 14rem) less its header, search, footer and, on a phone, the chips: the
                // whole gallery fits it, so only the pane scrolls.
                'h-[min(452px,calc(100dvh-27rem))] min-h-[220px] max-sm:h-[calc(100dvh-30rem)]'
              : 'h-[min(360px,calc(100dvh-20rem))] min-h-[220px]'
        } max-sm:flex-col`}
      >
        {sole ? null : (
          <nav
            ref={navRef}
            aria-label={`${things} groups`}
            data-category-rail=""
            className="flex w-[188px] shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-slate-100 bg-slate-50/60 p-1.5 [scrollbar-width:thin] max-sm:w-full max-sm:flex-row max-sm:gap-1 max-sm:overflow-x-auto max-sm:overflow-y-hidden max-sm:border-b max-sm:border-r-0 max-sm:[scrollbar-width:none] max-sm:[mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] dark:border-slate-800 dark:bg-slate-950/30"
          >
            {resultGroups?.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => jump(g.id)}
                className="flex h-9 w-full shrink-0 items-center gap-2 rounded-lg px-2 text-left text-slate-600 transition hover:bg-white/80 hover:text-slate-900 max-sm:w-auto dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white"
              >
                <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium max-sm:flex-none max-sm:whitespace-nowrap">
                  {g.label}
                </span>
                <CountBadge count={g.count} className="shrink-0" />
              </button>
            ))}
            {!resultGroups &&
              categories.map((c) => {
                const current = !matches && open?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-current={current || undefined}
                    onClick={() => choose(c.id)}
                    className={`group relative flex h-9 w-full shrink-0 items-center gap-2 rounded-lg pl-2 pr-1.5 text-left transition max-sm:w-auto max-sm:pr-2 ${
                      current
                        ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-brand-200 dark:ring-slate-700'
                        : 'text-slate-600 hover:bg-white/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white'
                    }`}
                  >
                    {/* The open group's accent, on the rail's edge (none on a phone's chip row). */}
                    <span
                      aria-hidden
                      className={`absolute -left-1.5 top-2 bottom-2 w-[3px] rounded-r-full bg-brand-500 transition-opacity duration-micro max-sm:hidden ${current ? 'opacity-100' : 'opacity-0'}`}
                    />
                    <span
                      aria-hidden
                      className="flex h-5 w-5 shrink-0 items-center justify-center [&>svg]:max-h-[18px] [&>svg]:max-w-[18px]"
                    >
                      {c.icon}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium max-sm:flex-none max-sm:whitespace-nowrap">
                      {c.label}
                    </span>
                    <CountBadge count={c.items.length} className="shrink-0" />
                  </button>
                );
              })}
          </nav>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div
            ref={paneRef}
            className="min-h-0 min-w-0 flex-1 overflow-y-auto [scrollbar-width:thin]"
          >
            <div ref={contentRef}>
              <div
                ref={headerRef}
                className="sticky top-0 z-[1] flex items-center gap-2 bg-white/95 px-3 pb-1.5 pt-2.5 backdrop-blur dark:bg-slate-900/95"
              >
                <span className="truncate text-[12.5px] font-semibold text-slate-800 dark:text-slate-100">
                  {matches ? `Results for “${query.trim()}”` : (open?.label ?? '')}
                </span>
                <CountBadge count={matches ? matches.length : (open?.items.length ?? 0)} />
              </div>
              {/* Keyed on what it shows, so a switch fades the new entries in. */}
              <div
                key={matches ? `?${query}` : (open?.id ?? '')}
                className="animate-fade-in px-2 pb-3"
              >
                {loading ? (
                  <p className="px-1 py-6 text-center text-[11.5px] text-slate-500 dark:text-slate-400">
                    {loadingMessage}
                  </p>
                ) : matches ? (
                  matches.length > 0 ? (
                    renderItems(matches)
                  ) : (
                    <NoMatches things={things} query={query} onClear={() => onQueryChange('')} />
                  )
                ) : open ? (
                  renderItems(open.items)
                ) : null}
              </div>
            </div>
          </div>
          {itemsFooter}
        </div>
      </div>
    </div>
  );
}
