'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CountBadge, NoMatches } from '@liveworkspace/ui';
import { SearchInput } from '../primitives/SearchInput';
import type { BrowserCategory, RailSection } from './palette-tools-nav';
import type { NoMatchesElsewhere } from './category-browser-types';

// The category browse as a two-pane picker (docs/specs/007-editor/toolbar-layout.md "The category bar"), for the
// category bar's flyouts (Icons, Stickers, Technology, Session): the groups down a rail on the left, each its glyph,
// name and count, and the open group's entries on the right under its name. One search across the top cuts across
// every group, as the drill-in browse's does. Nothing to drill into or back out of: every group is one press away,
// and the one open is always in view. The panes keep one height, so switching group never moves the flyout; a browse
// of one group (a Shapes side) hugs its entries instead.

/** A search's no-match state, saying where the words do find something when the host knows. */
function RailNoMatches({
  things,
  query,
  onClear,
  elsewhere,
}: {
  things: string;
  query: string;
  onClear: () => void;
  elsewhere: NoMatchesElsewhere | undefined;
}) {
  const there = elsewhere?.(query.trim()) ?? null;
  return (
    <NoMatches
      things={things}
      query={query}
      onClear={onClear}
      {...(there ? { hint: there.hint, go: there.go } : {})}
    />
  );
}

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
  gallery = false,
  elsewhere,
}: {
  categories: BrowserCategory<T>[];
  // The open group, or null for the first.
  openId: string | null;
  onOpen: (id: string) => void;
  // `sizing`: drawn unseen, to size a gallery's pane (below), so laid out plainly (no card taking a row of its own).
  renderItems: (items: T[], sizing?: boolean) => ReactNode;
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
  // A control on its own row above the search box, the panel's full width (the Icons category's side picker).
  searchAccessory?: ReactNode;
  // A row pinned to the bottom of the right pane, under its scrolling entries (the Icons category's Drop as Shape).
  itemsFooter?: ReactNode;
  // The labelled groups a search's hits come in, for a host that shows them so (the Icons category's Icons, Tech,
  // Brands and Stickers). While a search is typed the rail lists these instead of the browse groups, each a jump to
  // its group in the results (the element marked `data-result-group="<id>"`), so the rail matches what is shown.
  matchGroups?: (matches: T[]) => { id: string; label: string; count: number }[];
  // A preview gallery's pane (the Diagrams gallery's cards, Work Tracker 1922): as tall as its tallest group laid out
  // plainly, up to the room its flyout has (on a phone too), so switching group or searching never moves the footer;
  // a group shorter than that stretches its cards to fill it, so none leaves a blank under them. A search with no
  // match leaves every group in the rail, dimmed at none. The Icons and Technology catalogues keep the standard fixed
  // height.
  gallery?: boolean;
  // Where a search with no hits here finds some (CategoryBrowserProps `elsewhere`).
  elsewhere?: NoMatchesElsewhere | undefined;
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
  // A gallery's pane: its tallest group's height (each group drawn unseen beside it, out of the flow, and measured),
  // plus its heading and, on a phone, the chips above; no taller than the room its flyout has (its height cap, in
  // viewport units, less what sits above and below the pane). Unmeasured (no layout), the class's cap holds.
  const outerRef = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const sizersRef = useRef<HTMLDivElement>(null);
  const [galleryHeight, setGalleryHeight] = useState<number | null>(null);
  const galleryPane = gallery && !sole;
  useLayoutEffect(() => {
    const pane = outerRef.current;
    const column = columnRef.current;
    const sizers = sizersRef.current;
    if (!galleryPane || !pane || !column || !sizers || typeof ResizeObserver === 'undefined')
      return;
    const flyout = flyoutOf(pane);
    const measure = () => {
      const tallest = Math.max(
        0,
        ...[...sizers.children].map((group) => (group as HTMLElement).offsetHeight),
      );
      const above = column.getBoundingClientRect().top - pane.getBoundingClientRect().top;
      const below = column.offsetHeight - (paneRef.current?.offsetHeight ?? 0);
      const need = above + (headerRef.current?.offsetHeight ?? 0) + tallest + below;
      let room = Infinity;
      if (flyout) {
        const cap = parseFloat(getComputedStyle(flyout).maxHeight);
        const edges = flyout.offsetHeight - flyout.clientHeight;
        if (Number.isFinite(cap)) room = cap - edges - (flyout.scrollHeight - pane.offsetHeight);
      }
      const next = Math.max(MIN_GALLERY_PX, Math.floor(Math.min(need, room)));
      setGalleryHeight((was) => (was === next ? was : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(sizers);
    for (const group of sizers.children) watch.observe(group);
    if (flyout) watch.observe(flyout);
    window.addEventListener('resize', measure);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [galleryPane, loading, categories.length]);
  const resultGroups = matches && matches.length > 0 && matchGroups ? matchGroups(matches) : null;
  // The search's group in view (the last one jumped to or scrolled to), marked on the rail; null is the first.
  const [inView, setInView] = useState<string | null>(null);
  const markedGroup =
    resultGroups?.find((g) => g.id === inView)?.id ?? resultGroups?.[0]?.id ?? null;
  // Scrolling the results moves the mark to the group at the top of the pane.
  const spy = () => {
    const pane = paneRef.current;
    if (!pane || !resultGroups) return;
    const top = pane.getBoundingClientRect().top + (headerRef.current?.offsetHeight ?? 0) + 1;
    let at: string | null = null;
    for (const el of pane.querySelectorAll<HTMLElement>('[data-result-group]')) {
      if (el.getBoundingClientRect().top <= top) at = el.dataset.resultGroup ?? null;
    }
    // The pane scrolled to its foot: the last group is in view even when it is too short to reach the top.
    if (pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 1) {
      const all = pane.querySelectorAll<HTMLElement>('[data-result-group]');
      at = all[all.length - 1]?.dataset.resultGroup ?? at;
    }
    setInView(at);
  };
  // A gallery's search with no match: the groups stay, dimmed at none, so the rail says what the results do.
  const noneFound = gallery && !!matches && matches.length === 0;
  // A result group's link scrolls the results to it, under the pane's sticky heading; the search stays.
  const jump = (id: string) => {
    const pane = paneRef.current;
    const group = pane?.querySelector<HTMLElement>(`[data-result-group="${id}"]`);
    if (!pane || !group) return;
    const under = headerRef.current?.offsetHeight ?? 0;
    pane.scrollTop += group.getBoundingClientRect().top - pane.getBoundingClientRect().top - under;
    setInView(id);
  };
  const choose = (id: string) => {
    if (query) onQueryChange('');
    onOpen(id);
    if (paneRef.current) paneRef.current.scrollTop = 0;
  };
  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
        {/* The switch on a row of its own across the top, the search the full width under it (Thomas, 2026-12-19,
            Work Tracker 1980). */}
        {searchAccessory}
        <div data-rail-search="">
          {/* At the shared 32px control height, level with the panels' other fields. */}
          <SearchInput
            size="row"
            value={query}
            onChange={(next) => {
              setInView(null);
              onQueryChange(next);
            }}
            placeholder={search.placeholder}
            ariaLabel={search.ariaLabel}
            clearAriaLabel={search.clearAriaLabel}
            clearDescription={search.clearDescription}
          />
        </div>
      </div>
      {/* A rail beside the entries; on a phone, a row of chips over them, so the entries take the full width. A browse
          of one group (a Shapes side) has nothing to pick between: no rail, its entries the full width, in a pane that
          hugs them (contentRef above), as a few dozen tiles need less room than a catalogue. */}
      <div
        ref={outerRef}
        data-rail-pane={sole ? 'fit' : gallery ? 'gallery' : 'fixed'}
        style={
          sole && fit !== null
            ? { height: fit }
            : galleryPane && galleryHeight !== null
              ? { height: galleryHeight }
              : undefined
        }
        className={`flex ${
          sole
            ? // A gallery of one group (livesites's Footers) keeps a gallery's room; a few dozen tiles the short cap.
              `${gallery ? 'max-h-[calc(100dvh-26rem)] min-h-[220px]' : 'max-h-[min(272px,calc(100dvh-20rem))] min-h-[120px]'} transition-[height] duration-short ease-out motion-reduce:transition-none`
            : gallery
              ? // Its height is measured (above); until then, the flyout's cap (100dvh less 14rem) less its header,
                // search and footer.
                'max-h-[calc(100dvh-26rem)] min-h-[220px]'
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
            {withSections(
              resultGroups
                ? // A search's groups keep the rail's own rows: glyph, name and match count, the group in view marked as
                  // the open one is (a press jumps to it, the search stays).
                  resultGroups.map((g) => ({
                    id: g.id,
                    section: categories.find((c) => c.id === g.id)?.section,
                    row: (
                      <RailRow
                        key={g.id}
                        icon={categories.find((c) => c.id === g.id)?.icon}
                        label={g.label}
                        count={g.count}
                        current={markedGroup === g.id}
                        onClick={() => jump(g.id)}
                      />
                    ),
                  }))
                : categories.map((c) => ({
                    id: c.id,
                    section: c.section,
                    row: (
                      <RailRow
                        key={c.id}
                        icon={c.icon}
                        label={c.label}
                        count={noneFound ? 0 : c.items.length}
                        current={!matches && open?.id === c.id}
                        dim={noneFound}
                        onClick={() => choose(c.id)}
                      />
                    ),
                  })),
            )}
          </nav>
        )}
        <div
          ref={columnRef}
          className={`flex min-h-0 min-w-0 flex-1 flex-col${galleryPane ? ' relative' : ''}`}
        >
          <div
            ref={paneRef}
            onScroll={resultGroups ? spy : undefined}
            // scroll-pt: a focused entry scrolls clear of the sticky heading.
            className="min-h-0 min-w-0 flex-1 scroll-pt-10 overflow-y-auto [scrollbar-width:thin]"
          >
            {/* A gallery's entries fill the pane at least, so a short group's cards stretch to its foot. */}
            <div ref={contentRef} className={galleryPane ? 'flex min-h-full flex-col' : undefined}>
              <div
                ref={headerRef}
                className="sticky top-0 z-[1] flex items-center gap-2 bg-white/95 px-3 pb-1.5 pt-2.5 backdrop-blur dark:bg-slate-900/95"
              >
                {/* The open group's whole name, wrapping where the pane is narrow (Work Tracker 1960). */}
                <span className="min-w-0 text-[12.5px] font-semibold leading-tight text-slate-800 [overflow-wrap:anywhere] dark:text-slate-100">
                  {matches ? `Results for “${query.trim()}”` : (open?.label ?? '')}
                </span>
                <CountBadge count={matches ? matches.length : (open?.items.length ?? 0)} />
              </div>
              {/* Keyed on what it shows, so a switch fades the new entries in. */}
              <div
                key={matches ? `?${query}` : (open?.id ?? '')}
                // The arrow keys walk these (category-flyout-keys.ts).
                data-rail-entries=""
                className={`animate-fade-in px-2 pb-3${galleryPane ? ' flex flex-1 flex-col' : ''}`}
              >
                {loading ? (
                  <p className="px-1 py-6 text-center text-[11.5px] text-slate-500 dark:text-slate-400">
                    {loadingMessage}
                  </p>
                ) : matches ? (
                  matches.length > 0 ? (
                    renderItems(matches)
                  ) : (
                    <RailNoMatches
                      things={things}
                      query={query}
                      onClear={() => onQueryChange('')}
                      elsewhere={elsewhere}
                    />
                  )
                ) : open ? (
                  renderItems(open.items)
                ) : null}
              </div>
            </div>
          </div>
          {/* A gallery's groups, each laid out plainly, unseen and out of the flow, for the pane's height (above):
              never pressed, focused or read. */}
          {galleryPane && !loading ? (
            <div
              ref={sizersRef}
              aria-hidden
              inert
              data-gallery-sizers=""
              className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden"
            >
              {categories.map((c) => (
                <div key={c.id} data-gallery-sizer="" className="px-2 pb-3">
                  {renderItems(c.items, true)}
                </div>
              ))}
            </div>
          ) : null}
          {itemsFooter}
        </div>
      </div>
    </div>
  );
}

// The least a gallery's pane is, however little room its flyout has: two cards' height.
const MIN_GALLERY_PX = 220;

// The flyout a pane hangs in: the nearest box above it with a height cap.
function flyoutOf(el: HTMLElement): HTMLElement | null {
  for (let up = el.parentElement; up; up = up.parentElement) {
    if (getComputedStyle(up).maxHeight !== 'none') return up;
  }
  return null;
}

// The rail's rows, each section's heading above its first (livediagram/docs/specs/010-palette/palette-category-browse.md
// "Groups under headings"). A row with no section, or the same as the row before, has none.
function withSections(
  rows: { id: string; section: RailSection | undefined; row: ReactNode }[],
): ReactNode[] {
  return rows.flatMap(({ id, section, row }, i) =>
    section && section.id !== rows[i - 1]?.section?.id
      ? [<RailHeading key={`section:${section.id}:${id}`} section={section} first={i === 0} />, row]
      : [row],
  );
}

// A section's heading on the rail: its glyph and name, small and muted, a little apart from the section above (a
// quiet label in a phone's chip row).
function RailHeading({ section, first }: { section: RailSection; first: boolean }) {
  return (
    <div
      data-rail-section={section.id}
      className={`flex shrink-0 items-center gap-1.5 px-2 pb-1 text-[11px] font-semibold leading-none text-slate-500 dark:text-slate-400 max-sm:pb-0 max-sm:pl-1 max-sm:pr-0 max-sm:pt-0 ${first ? 'pt-1' : 'pt-3'}`}
    >
      {section.icon ? (
        <span
          aria-hidden
          className="flex size-3.5 shrink-0 items-center justify-center [&>svg]:max-h-3.5 [&>svg]:max-w-3.5 [&>*]:size-3.5"
        >
          {section.icon}
        </span>
      ) : null}
      <span className="whitespace-nowrap">{section.label}</span>
    </div>
  );
}

// One row of the rail (a chip on a phone): its glyph, name and count, the open one raised with the brand edge.
function RailRow({
  icon,
  label,
  count,
  current,
  dim = false,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  count: number;
  current: boolean;
  dim?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={current || undefined}
      onClick={onClick}
      // At least a row tall, taller where its name takes two lines (Work Tracker 1960: never an ellipsis).
      className={`group relative flex min-h-9 w-full shrink-0 items-center gap-2 rounded-lg py-1.5 pl-2 pr-1.5 text-left transition max-sm:w-auto max-sm:pr-2 ${
        current
          ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-brand-200 dark:ring-slate-700'
          : 'text-slate-600 hover:bg-white/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white'
      }${dim ? ' opacity-50' : ''}`}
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
        {icon}
      </span>
      {/* The whole name, always (Work Tracker 1960): a long one wraps onto a second line in the rail rather than clip,
          and a phone's chip is as wide as its name, the row scrolling sideways. */}
      <span
        data-rail-label=""
        className="min-w-0 flex-1 text-[12.5px] font-medium leading-[1.2] [overflow-wrap:anywhere] max-sm:flex-none max-sm:whitespace-nowrap"
      >
        {label}
      </span>
      <CountBadge count={count} className="shrink-0" />
    </button>
  );
}
