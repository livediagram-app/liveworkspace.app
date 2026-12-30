'use client';

import { useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import type {
  BrowserCategory,
  CategoryBrowser,
  NoMatchesElsewhere,
} from './category-browser-types';
import type { RailSection } from './palette-tools-nav';
import { DEFAULT_HINT, FlyoutFooter, Kbd, TOUCH_HINT } from './category-flyout-items';
import { ResultGroup } from './PaletteResultGroup';

// A palette category as a gallery (livediagram's docs/specs/010-palette/palette-top-level-categories.md "Diagrams",
// Work Tracker 1922; docs/specs/008-canvas/canvas-and-palette.md "Shapes category", Work Tracker 1956): the Icons
// category's frame, its named groups down the rail (a row of chips on a phone), and the open group's items on the
// right. Diagrams draws them as cards two across, each a picture of what it places over its name and one line (its
// `preview`); Shapes as the editor's picture tiles, whose glyph is the answer (ShapesCategoryTab). One search looks
// through every group, its hits in labelled groups in the rail's order, the rail counting each group's. The group last
// opened is the host's to keep (`group`, `onGroup`). A footer names the pointed-at item and says what it does, as the
// category flyout's does.

/** An item as the gallery reads it: its id and its words (what a search and the footer read). */
export type PreviewGalleryItem = {
  id: string;
  label: string;
  description: string;
};

/** One of the gallery's groups: its rail entry and its items, in order. */
export type PreviewGalleryGroup<T> = {
  id: string;
  label: string;
  icon: ReactNode;
  items: T[];
  // The heading the rail files it under, with its neighbours that share it (livesites's Connected kinds by app).
  section?: RailSection | undefined;
};

/** The gallery, made once per editor at module scope with its browse. */
export function createPreviewGalleryTab({
  PaletteCategoryBrowser,
}: {
  PaletteCategoryBrowser: CategoryBrowser;
}) {
  function PreviewGalleryTab<T extends PreviewGalleryItem>({
    root,
    things,
    groups,
    group,
    onGroup,
    search,
    renderCards,
    footerItem,
    searchInput,
    telemetry,
    hint = { click: DEFAULT_HINT, touch: TOUCH_HINT },
    initialQuery = '',
    elsewhere,
    footerLines = 2,
  }: {
    // The category's name, for the browse's breadcrumb where it drills in.
    root: string;
    // What it holds, plural and lowercase ("diagrams"), for its no-match state.
    things: string;
    groups: readonly PreviewGalleryGroup<T>[];
    // The group open, the host's to remember; one not offered opens the first.
    group: string;
    onGroup: (id: string) => void;
    // The search over every group's items, in rank order.
    search: (query: string, items: readonly T[]) => T[];
    // The editor's cards for a list of items (a PreviewCardGrid of PreviewCards), told when one is pointed at.
    // `sizing`: drawn unseen to size the pane, so laid out plainly (no card `wide`).
    renderCards: (items: T[], onHover: (item: T | null) => void, sizing?: boolean) => ReactNode;
    // What the footer says of the pointed-at item: its name and what it does.
    footerItem: (item: T) => { name: string; text: ReactNode; shortcut?: string | undefined };
    searchInput: {
      placeholder: string;
      ariaLabel: string;
      clearAriaLabel: string;
      clearDescription: string;
    };
    telemetry: { openedType: string; searchedType: string };
    // The footer's line while nothing is pointed at, for a pointer and for touch.
    hint?: { click: string; touch: string };
    // The footer's lines of description under the name: 1 where every card already shows its own line (livesites's
    // section galleries), so the footer stands no taller than it needs.
    footerLines?: 1 | 2;
    // The words the search opens with (livesites's gallery opened from another's no-match state, its search kept).
    initialQuery?: string;
    // Where a search with no hits here finds some (CategoryBrowserProps `elsewhere`).
    elsewhere?: NoMatchesElsewhere | undefined;
  }) {
    const [query, setQuery] = useState(initialQuery);
    const [hovered, setHovered] = useState<T | null>(null);
    const categories: BrowserCategory<T>[] = groups.map((g) => ({
      id: g.id,
      label: g.label,
      icon: g.icon,
      items: g.items,
      section: g.section,
    }));
    const open = groups.some((g) => g.id === group) ? group : (groups[0]?.id ?? null);
    // By id: a host may hand the same items as new objects each render (Shapes' sides are built afresh). An item in
    // several groups (a shape two notations use, Work Tracker 1965) belongs, for a search, to the first.
    const groupOf = (item: T) => groups.find((g) => g.items.some((t) => t.id === item.id));
    // Every group's items, each once, in the rail's order: a search lists a shared item once.
    const everyItem = () => {
      const seen = new Set<string>();
      return groups.flatMap((g) => g.items).filter((t) => !seen.has(t.id) && !!seen.add(t.id));
    };
    const searching = query.trim() !== '';
    // A search's hits by group, in the rail's order, each group's in rank order; a group with no match is left out.
    const hitsByGroup = (items: T[]) =>
      groups
        .map((g) => ({ group: g, items: items.filter((t) => groupOf(t) === g) }))
        .filter((g) => g.items.length > 0);
    const renderItems = (items: T[], sizing = false): ReactNode => {
      // A group drawn unseen to size the pane is its cards alone; only a search's hits come in labelled groups.
      if (sizing) return renderCards(items, setHovered, true);
      if (!searching || groups.length < 2) return renderCards(items, setHovered);
      return (
        <div className="flex flex-col gap-3">
          {hitsByGroup(items).map(({ group: g, items: found }) => (
            <ResultGroup key={g.id} id={g.id} title={g.label}>
              {renderCards(found, setHovered)}
            </ResultGroup>
          ))}
        </div>
      );
    };
    // The footer names a card only while it is in view: a new group or search clears it back to its hint.
    const inView =
      hovered &&
      (searching
        ? true
        : !!groups.find((g) => g.id === open)?.items.some((t) => t.id === hovered.id));
    const shown = hovered && inView ? footerItem(hovered) : null;
    return (
      // Leaving the gallery clears the footer back to its hint.
      <div className="flex flex-col" onPointerLeave={() => setHovered(null)}>
        <PaletteCategoryBrowser<T>
          root={root}
          categories={categories}
          openId={open}
          onOpen={onGroup}
          gallery
          search={(q) => search(q, everyItem())}
          renderItems={renderItems}
          query={query}
          onQueryChange={(next) => {
            setHovered(null);
            setQuery(next);
          }}
          searchInput={searchInput}
          telemetry={telemetry}
          things={things}
          elsewhere={elsewhere}
          matchGroups={(matches) =>
            hitsByGroup(matches).map(({ group: g, items }) => ({
              id: g.id,
              label: g.label,
              count: items.length,
            }))
          }
        />
        <FlyoutFooter item={shown} hint={hint.click} touchHint={hint.touch} lines={footerLines} />
      </div>
    );
  }

  return { PreviewGalleryTab };
}

/** The cards of a preview gallery: two across, at every width the flyout takes. A wide card (a strip of a diagram)
 *  takes a row of its own, and the next two narrow cards pair up beside each other rather than leave a gap. */
export function PreviewCardGrid({
  children,
  hug = false,
}: {
  children: ReactNode;
  // Each row as tall as its own card (livesites's sections, whose pictures each set their own height), never stretched
  // to the pane or to the tallest card.
  hug?: boolean;
}) {
  // pt-1: room under the pane's sticky heading for a card lifting on hover, so its top edge is never cut.
  // Its rows share what height the pane has (auto-rows-fr, flex-1 in a gallery's pane), so a group shorter than the
  // pane stretches its cards to its foot rather than leave a blank under them.
  return (
    <ul
      className={`grid grid-flow-row-dense grid-cols-2 gap-2 pt-1 ${hug ? 'content-start items-start' : 'flex-1 auto-rows-fr'}`}
    >
      {children}
    </ul>
  );
}

/** A preview card's picture plate: a scrap of the canvas (`paper`), the picture fitted inside it (absolutely, so it
 *  fills a plate stretched taller than its least). */
export const PREVIEW_PLATE_CLASS =
  'relative flex min-h-[136px] flex-1 w-full items-center justify-center overflow-hidden rounded-lg ring-1 ring-inset ring-slate-900/5 max-sm:min-h-[112px] dark:ring-white/10';
// A plate whose height the host sets.
const PREVIEW_PLATE_SIZED_CLASS =
  'relative flex shrink-0 w-full items-center justify-center overflow-hidden rounded-lg ring-1 ring-inset ring-slate-900/5 dark:ring-white/10';

/** One card of a preview gallery: the picture of what it places on a scrap of the canvas, its name with its key and
 *  one line under it, pressed while `active` (armed). The button's own props (its press, drag, names and the
 *  `data-flyout-item` the flyout's arrow keys walk) are the editor's. */
export function PreviewCard({
  preview,
  paper,
  name,
  blurb,
  shortcut,
  active,
  disabled = false,
  index = 0,
  wide = false,
  plateHeight,
  ...button
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'name'> & {
  // The picture: the editor's drawing of exactly what the card places.
  preview: ReactNode;
  // The canvas colour the picture is drawn on, filling the plate around it.
  paper: string;
  name: ReactNode;
  blurb: ReactNode;
  shortcut?: string | undefined;
  active: boolean;
  disabled?: boolean;
  // Its place in the list, for the cards' cascade in.
  index?: number;
  // A picture much wider than tall (a row of chevrons, a timeline): the card takes the row, so it reads at twice the
  // size.
  wide?: boolean;
  // The plate's height in px where the host knows the picture's shape (livesites's short header and footer sections), in
  // place of the default, so a short picture is not lost in a tall plate.
  // 'auto': the picture sets the plate's height.
  plateHeight?: number | 'auto';
}) {
  return (
    <li
      data-wide={wide || undefined}
      className={`stagger-enter flex animate-fade-in${wide ? ' col-span-2' : ''}`}
      style={{ '--stagger-i': index } as CSSProperties}
    >
      <button
        type="button"
        data-preview-card=""
        {...button}
        className={`group flex w-full flex-col gap-1.5 rounded-xl p-1.5 pb-2 text-left ring-1 transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 ${
          disabled
            ? 'cursor-not-allowed opacity-50 ring-slate-200 dark:ring-slate-700'
            : active
              ? 'bg-brand-50 ring-2 ring-brand-400 dark:bg-brand-500/15 dark:ring-brand-400/70'
              : 'ring-slate-200 hover:-translate-y-px hover:shadow-md hover:ring-slate-300 motion-reduce:hover:translate-y-0 dark:ring-slate-700/80 dark:hover:ring-slate-600'
        }`}
      >
        <span
          aria-hidden
          className={plateHeight ? PREVIEW_PLATE_SIZED_CLASS : PREVIEW_PLATE_CLASS}
          style={{
            backgroundColor: paper,
            ...(typeof plateHeight === 'number' ? { height: plateHeight } : {}),
          }}
        >
          {preview}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5 px-1">
          <span className="flex items-center gap-1.5 text-[12.5px] font-semibold leading-tight text-slate-800 dark:text-slate-100">
            <span className="truncate">{name}</span>
            {/* No key to press on a touch screen, as a tile's corner key hides there too. */}
            {shortcut && !disabled ? (
              <span className="flex pointer-coarse:hidden">
                <Kbd small>{shortcut}</Kbd>
              </span>
            ) : null}
          </span>
          {/* Two lines kept for every blurb, one line or two, so two cards in a row draw their pictures alike; a card alone
              on its row keeps only what its blurb needs. */}
          <span
            className={`line-clamp-2 text-[11.5px] leading-snug text-slate-500 dark:text-slate-400 ${wide ? '' : 'min-h-[2lh]'}`}
          >
            {blurb}
          </span>
        </span>
      </button>
    </li>
  );
}
