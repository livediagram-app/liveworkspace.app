'use client';

// The layout gallery (docs/specs/007-editor/pages-mode.md "The layout gallery"): the layouts a page
// can start from, drawn in the tab's theme, one category at a time as Add an Action offers its
// actions. A search and Surprise Me along the top, the categories down the side (the shared
// CategoryRail; a row of chips on a phone), and the chosen category's layouts in large tiles beside
// them; a search looks in every category, its matches in a section a category. It opens on the
// category the page's place in its tab suggests (startingCategory). A press places the layout at
// once, over anything on the page (one undo step brings it back); hovering or focusing a tile
// previews it on the page where the host shows one. The title bar's Layout popover and a phone's
// sheet.
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { lucideDices } from '@liveworkspace/icons/lucide';
import {
  elementIdsOnPage,
  layOutPages,
  pageKindOf,
  pagesOf,
  type LaidOutPage,
} from '@livedocuments/document';
import {
  layoutCatalogueFor,
  warmLayoutPlaceholders,
  type PageLayoutId,
} from '@livedocuments/templates';
import { lucideGlyph, NoMatches } from '@livedocuments/ui';
import type { LayoutPreviewAsk } from '@liveworkspace/workbench/lib/layout-preview-settle';
import { FilterSearchBox } from '@liveworkspace/workbench/components/primitives/FilterSearchBox';
import { CategoryChips } from '@liveworkspace/workbench/components/primitives/CategoryChips';
import { CategoryRail } from '@liveworkspace/workbench/components/primitives/CategoryRail';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { prefetchWhenIdle } from '@liveworkspace/workbench/lib/idle-prefetch';
import { EditorContext } from '@/app/document/[id]/EditorContext';
import { track } from '@/lib/telemetry';
import { LayoutTile } from './LayoutTile';
import {
  categoryCounts,
  gallerySections,
  startingCategory,
  surprisePick,
  tileStep,
} from './layout-gallery-filter';
import { usePlacedLayout } from '@liveworkspace/workbench/components/canvas/layout-gallery/usePlacedLayout';
import { useTileWidth } from '@liveworkspace/workbench/components/canvas/layout-gallery/useTileWidth';

const DicesIcon = lucideGlyph(lucideDices, 15);

// The placeholders a page's carried content is told apart from, gathered once while the gallery
// is open and idle, so the first hover preview (or press) does not wait on them.
const warmPlaceholders = async () => warmLayoutPlaceholders();

// The least a tile's preview is wide, by the page's shape: a landscape slide reads at this width,
// a tall page needs less to show the same (it is drawn taller).
const MIN_TILE_LANDSCAPE = 156;
const MIN_TILE_PORTRAIT = 112;
// The gap between tiles, and the tile's padding round its preview (LayoutTile's p-1.5).
const TILE_GAP = 8;
const TILE_PAD = 12;

type LayoutGalleryProps = {
  page: LaidOutPage;
  onApply: (layout: PageLayoutId) => void;
  // Shows a layout on the page while its tile is hovered or focused; null takes it away.
  onPreview: (layout: PageLayoutId | null, how?: LayoutPreviewAsk) => void;
  // Surprise Me's pick; absent, it is placed as a press is. A host that closes on a press passes
  // one that places without closing, so the person can roll again and watch the page change.
  onSurprise?: (layout: PageLayoutId) => void;
  // How tall the scrolling area may grow, in CSS (the host's room).
  maxHeight?: string;
  // Each tile's description under its name, where the gallery is wide enough to read it.
  described?: boolean;
  // The search takes the keyboard as the gallery opens (a desktop popover or card, never a phone,
  // whose keyboard would cover it).
  autoFocus?: boolean;
  // The page's place among its tab's pages (from 0) and how many there are: the category it opens on.
  pageAt?: number;
  pageCount?: number;
  // The categories down the side (a desktop); off, a row of chips over the tiles (a phone's sheet).
  rail?: boolean;
};

export function LayoutGallery({
  page,
  onApply,
  onPreview,
  onSurprise = onApply,
  maxHeight = '420px',
  described = false,
  autoFocus = false,
  pageAt = 0,
  pageCount = 1,
  rail = true,
}: LayoutGalleryProps) {
  const { categories, layouts } = layoutCatalogueFor(pageKindOf(page));
  const chips = useMemo(() => categoryCounts(layouts, categories), [layouts, categories]);
  // Chosen afresh each time the gallery opens (nothing remembered), by the page's place.
  const [category, setCategory] = useState(() =>
    startingCategory(
      pageAt,
      pageCount,
      chips.map((c) => c.id),
    ),
  );
  const [query, setQuery] = useState('');
  const [rolling, setRolling] = useState(false);
  // The layout last placed from here while the gallery stays open (Surprise Me, or a press where
  // the host keeps it), while it is on the page: its tile shows as Placed.
  const tab = useContext(EditorContext)?.activeTab;
  const onPage = useMemo(
    () => (tab ? [...elementIdsOnPage(tab.elements, layOutPages(pagesOf(tab)), page.id)] : null),
    [tab, page.id],
  );
  const [placed, setPlaced] = usePlacedLayout<PageLayoutId>(onPage);
  const lastSurprise = useRef<PageLayoutId | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => prefetchWhenIdle([warmPlaceholders]), []);
  const sections = useMemo(
    () => gallerySections(layouts, categories, category, query),
    [layouts, categories, category, query],
  );
  const searching = query.trim() !== '';
  const portrait = page.rect.height > page.rect.width;
  const {
    ref: grid,
    cols,
    tileWidth,
  } = useTileWidth(portrait ? MIN_TILE_PORTRAIT : MIN_TILE_LANDSCAPE, TILE_GAP);
  const thumbWidth = Math.max(40, Math.floor(tileWidth - TILE_PAD));
  // Steady across renders (the host's handlers are fresh closures), so a roll or a press re-renders
  // only the tiles whose Placed mark changes, not every memoised tile.
  const latestApply = useLatest(onApply);
  const latestPreview = useLatest(onPreview);
  const pick = useCallback(
    (id: PageLayoutId) => {
      setPlaced(id);
      latestApply.current(id);
    },
    [latestApply, setPlaced],
  );
  const preview = useCallback(
    (id: PageLayoutId | null, how?: LayoutPreviewAsk) => latestPreview.current(id, how),
    [latestPreview],
  );
  // A new choice of what to show starts at the top of it.
  const toTop = () => {
    if (scroller.current) scroller.current.scrollTop = 0;
  };
  const choose = (id: string) => {
    setCategory(id);
    toTop();
  };
  // The arrow keys walk the tiles: across a row and down a column of the tile's own grid; Left
  // from a row's first tile goes back to the chosen category, Up from the top row to the search.
  const root = useRef<HTMLDivElement>(null);
  const tileList = () =>
    Array.from(scroller.current?.querySelectorAll<HTMLButtonElement>('[data-layout-tile]') ?? []);
  const toChosenCategory = () =>
    root.current?.querySelector<HTMLButtonElement>('[data-rail-category][aria-current]')?.focus();
  const onTilesKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const list = tileList();
    const tile = document.activeElement as HTMLButtonElement;
    const at = list.indexOf(tile);
    if (at < 0) return;
    const step = tileStep(
      e.key,
      at,
      sections.map((s) => s.layouts.length),
      cols,
    );
    if (step === null) return;
    e.preventDefault();
    if (step !== 'edge') list[step]?.focus();
    else if (e.key === 'ArrowUp') root.current?.querySelector<HTMLInputElement>('input')?.focus();
    else if (rail && !searching) toChosenCategory();
    else list[at - 1]?.focus();
  };
  const surprise = () => {
    const id = surprisePick(
      sections.flatMap((s) => s.layouts),
      lastSurprise.current,
      Math.random(),
    );
    if (!id) return;
    lastSurprise.current = id;
    setPlaced(id);
    track('Tab', 'Changed', 'PageLayoutSurprise');
    setRolling(true);
    onPreview(null);
    onSurprise(id);
  };
  const shownCount = sections.reduce((n, s) => n + s.layouts.length, 0);
  return (
    <div ref={root} data-layout-gallery="" className="flex min-h-0 flex-col gap-2">
      <div className="flex shrink-0 items-center gap-2">
        <div className="min-w-0 flex-1">
          <FilterSearchBox
            query={query}
            onQuery={(q) => {
              setQuery(q);
              toTop();
            }}
            chips={[]}
            onClear={() => setQuery('')}
            placeholder={`Search ${layouts.length} layouts`}
            ariaLabel="Search layouts"
            autoFocus={autoFocus}
          />
        </div>
        <button
          type="button"
          onClick={surprise}
          disabled={shownCount === 0}
          className="flex h-[30px] shrink-0 items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-200 transition hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-50 dark:bg-brand-500/15 dark:text-brand-100 dark:ring-brand-400/30 dark:hover:bg-brand-500/25"
        >
          <span
            aria-hidden
            className={rolling ? 'animate-dice-roll' : ''}
            onAnimationEnd={() => setRolling(false)}
          >
            <DicesIcon />
          </span>
          Surprise Me
        </button>
      </div>
      {rail || searching ? null : (
        <CategoryChips
          chips={chips}
          value={category}
          onChoose={choose}
          ariaLabel="Layout categories"
        />
      )}
      <div className="flex min-h-0 gap-3">
        {rail ? (
          // As tall as the tiles may grow, scrolling on its own should the categories run longer.
          <div
            className="w-32 shrink-0 overflow-y-auto border-r border-slate-100 pr-2 dark:border-slate-800"
            style={{ maxHeight }}
          >
            <CategoryRail
              categories={chips}
              value={category}
              onChoose={choose}
              ariaLabel="Layout categories"
              disabled={searching}
              onRight={() => tileList()[0]?.focus()}
            />
          </div>
        ) : null}
        <div
          ref={scroller}
          className="-mx-1 min-h-0 min-w-0 flex-1 overflow-y-auto px-1"
          style={{ maxHeight }}
          onKeyDown={onTilesKey}
          onPointerLeave={() => onPreview(null)}
          onBlur={() => onPreview(null)}
        >
          <div ref={grid}>
            {sections.length === 0 ? (
              <NoMatches
                things="layouts"
                query={query}
                onClear={() => setQuery('')}
                className="py-8"
              />
            ) : (
              // Keyed by what is shown, so a new choice cascades in afresh.
              <div key={`${category}|${query}`} className="animate-view-forward">
                {sections.map((s) => (
                  <section key={s.id ?? 'results'} aria-label={s.label ?? 'Layouts'}>
                    {s.label ? (
                      <h3 className="sticky top-0 z-10 flex items-baseline gap-2 bg-white/95 px-1.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 backdrop-blur-sm dark:bg-slate-900/95 dark:text-slate-400">
                        {s.label}
                        <span className="font-normal tabular-nums">{s.layouts.length}</span>
                      </h3>
                    ) : null}
                    <div
                      className="lvd-cascade grid pb-2"
                      style={{
                        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                        columnGap: TILE_GAP,
                        rowGap: TILE_GAP / 2,
                      }}
                    >
                      {s.layouts.map((l) => (
                        <LayoutTile
                          key={l.id}
                          layout={l}
                          page={page}
                          width={thumbWidth}
                          described={described}
                          current={l.id === placed}
                          scrollRoot={scroller}
                          onPick={pick}
                          onPreview={preview}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
