'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { BrandIconDef, StickerDef } from '@liveworkspace/icons';
import { SwitchRow, lucideGlyph } from '@liveworkspace/ui';
import { lucideCloud, lucideShapes, lucideSmile, lucideTag } from '@liveworkspace/icons/lucide';
import { PaletteDropdown, type PaletteDropdownOption } from './PaletteDropdown';

const IconsSideGlyph = /* @__PURE__ */ lucideGlyph(lucideShapes, 14);
const TechSideGlyph = /* @__PURE__ */ lucideGlyph(lucideCloud, 14);
const BrandsSideGlyph = /* @__PURE__ */ lucideGlyph(lucideTag, 14);
const StickersSideGlyph = /* @__PURE__ */ lucideGlyph(lucideSmile, 14);
import type { IconDef } from '../../lib/icon-types';
import { searchBrandIcons } from '../../lib/brand-icons';
import { searchTechIcons, type TechIconDef } from '../../lib/tech-icons';
import { useBrandIcons } from '../../hooks/ui/useBrandIcons';
import {
  readLocalStorageValue,
  useLocalStorageValue,
  writeLocalStorageValue,
} from '../../hooks/ui/useLocalStorageValue';
import type { BrowserCategory, CategoryBrowser } from './category-browser-types';
import { setIconDropMode, useIconDropMode } from './icon-drop-mode';

// The palette's Icons category (docs/specs/008-canvas/canvas-and-palette.md "Icons category"): every mark a person puts
// on the canvas in one category, in every product and every mode (Work Tracker 1910). Four catalogues, each a side:
// the line-art glyphs (Icons), the cloud and infrastructure marks (Tech), the SaaS tool marks (Brands) and the colour
// stickers (Stickers). An Icons, Tech, Brands, Stickers dropdown left of its search box picks which one it browses; one
// search looks through all four, its results in four labelled groups in the switch's order.

export type IconsSide = 'icons' | 'tech' | 'brands' | 'stickers';

/** The sides, in the switch's order, which is also the order of the search's groups. */
export const ICONS_SIDES: readonly IconsSide[] = ['icons', 'tech', 'brands', 'stickers'];

// The side last browsed, kept in this browser so the category reopens on it. A convenience: a refused or cleared
// storage only means it opens on Icons (useLocalStorageValue reads and writes inside try/catch).
export const ICONS_SIDE_KEY = 'palette:icons-side';

const isSide = (v: string | null): v is IconsSide => ICONS_SIDES.includes(v as IconsSide);

/** Which side the Icons category browses: the one last picked, Icons until then. */
export function useIconsSide(): IconsSide {
  const stored = useLocalStorageValue(ICONS_SIDE_KEY);
  return isSide(stored) ? stored : 'icons';
}

/** The side the Icons category browses, read once outside render (a cache keyed by side, a strip leaving). */
export function readIconsSide(): IconsSide {
  const stored = readLocalStorageValue(ICONS_SIDE_KEY);
  return isSide(stored) ? stored : 'icons';
}

/** Turns the Icons category to a side, for every palette showing it. */
export function setIconsSide(side: IconsSide): void {
  writeLocalStorageValue(ICONS_SIDE_KEY, side);
}

// The categories that became sides, by every id they were ever asked for by: an old link, a tour, a layout's opener.
const SIDE_OF_CATEGORY: Readonly<Record<string, IconsSide>> = {
  stickers: 'stickers',
  technology: 'tech',
  tech: 'tech',
  brands: 'brands',
};

/** The side a retired category id stands for (Stickers, Tech, Technology, Brands), or null for any other id. Pure: a
 *  surface that only shows a side (an opener's popover) reads it without moving the remembered side. */
export function iconsSideFor(id: string): IconsSide | null {
  return SIDE_OF_CATEGORY[id] ?? null;
}

/** The category that shows `id` now: Icons for a retired catalogue category, else `id` itself. Pure. */
export function paletteCategoryFor(id: string): string {
  return iconsSideFor(id) ? 'icons' : id;
}

/** The category to open for a request by id. Stickers, Tech (Technology) and Brands are no longer categories of their
 *  own: a request for one (an old link, a tour, another surface) opens Icons on that side. */
export function openedPaletteCategory(id: string): string {
  const side = iconsSideFor(id);
  if (!side) return id;
  setIconsSide(side);
  return 'icons';
}

// A side a host shows the category on without moving the remembered one: an opener's popover (Popular's AWS opener
// shows the Tech side's AWS group). Null follows the remembered side.
export const IconsSideOverride = createContext<IconsSide | null>(null);

// The sides as the Browse dropdown lists them, each with its glyph.
const SIDES: PaletteDropdownOption[] = [
  { id: 'icons', label: 'Icons', icon: <IconsSideGlyph /> },
  { id: 'tech', label: 'Tech', icon: <TechSideGlyph /> },
  { id: 'brands', label: 'Brands', icon: <BrandsSideGlyph /> },
  { id: 'stickers', label: 'Stickers', icon: <StickersSideGlyph /> },
];

// What each side's browse is called and counted as: its breadcrumb root, its rail's name, its loading note, and the
// telemetry names each catalogue's browse always counted under, so the charts read on.
const SIDE_BROWSE: Readonly<
  Record<
    IconsSide,
    {
      root: string;
      things: string;
      loading: string;
      telemetry: { openedType: string; searchedType: string };
    }
  >
> = {
  icons: {
    root: 'Icons',
    things: 'icons',
    loading: 'Loading icons…',
    telemetry: { openedType: 'IconGroup', searchedType: 'IconSearch' },
  },
  tech: {
    root: 'Tech',
    things: 'tech',
    loading: 'Loading icons…',
    telemetry: { openedType: 'TechGroup', searchedType: 'TechSearch' },
  },
  brands: {
    root: 'Brands',
    things: 'brands',
    loading: 'Loading brands…',
    telemetry: { openedType: 'BrandGroup', searchedType: 'BrandSearch' },
  },
  stickers: {
    root: 'Stickers',
    things: 'stickers',
    loading: 'Loading stickers…',
    telemetry: { openedType: 'StickerGroup', searchedType: 'StickerSearch' },
  },
};

type Entry = IconDef | TechIconDef | BrandIconDef | StickerDef;
// A sticker carries its flavour (`kind`), a Tech mark its provider, a Brands mark its group and aliases; an icon is
// its primitives.
const isSticker = (entry: Entry): entry is StickerDef => 'kind' in entry;
const isTech = (entry: Entry): entry is TechIconDef => 'provider' in entry;
const isBrand = (entry: Entry): entry is BrandIconDef => 'aliases' in entry;
const isIcon = (entry: Entry): entry is IconDef => 'prims' in entry;

// What an editor hands the category: its browse, and the four catalogues' grids and groups (its IconPickerTab,
// TechPickerTab, BrandPickerTab and StickerPickerTab bindings).
export type IconsCategoryDeps = {
  PaletteCategoryBrowser: CategoryBrowser;
  IconGrid: (props: {
    icons: IconDef[];
    addIcon: (iconId: string) => void;
    bounded?: boolean;
  }) => ReactNode;
  TechGrid: (props: {
    icons: TechIconDef[];
    addTechIcon: (iconId: string) => void;
    bounded?: boolean;
  }) => ReactNode;
  BrandGrid: (props: {
    icons: BrandIconDef[];
    addBrandIcon: (iconId: string) => void;
    bounded?: boolean;
  }) => ReactNode;
  StickerGrid: (props: {
    stickers: StickerDef[];
    addSticker: (stickerId: string) => void;
    bounded?: boolean;
  }) => ReactNode;
  iconBrowseGroups: () => BrowserCategory<IconDef>[];
  techBrowseGroups: () => BrowserCategory<TechIconDef>[];
  brandBrowseGroups: () => BrowserCategory<BrandIconDef>[];
  stickerBrowseGroups: () => BrowserCategory<StickerDef>[];
  // Whether this editor drops a glyph as a Shape when asked (its create path reads readIconDropMode), so the Icons
  // side shows the Drop as Shape switch. An editor that has not wired the drop leaves it out and shows none.
  dropAsShape?: boolean;
};

// The Icons side's Drop as Shape switch (livediagram/docs/specs/004-interface-design/iconography.md "Acts as a
// shape"), at the bottom of the items side, right-aligned; the gallery above it is untouched.
function DropAsShapeRow() {
  const mode = useIconDropMode();
  return (
    <div className="flex shrink-0 justify-end border-t border-slate-100 px-3 py-1 dark:border-slate-800">
      <SwitchRow
        checked={mode === 'shape'}
        onChange={(on) => setIconDropMode(on ? 'shape' : 'icon')}
        layout="inline-flex items-center gap-2 rounded-md text-left max-sm:min-h-11"
        className="px-1.5 py-1 text-[11.5px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
      >
        Drop as Shape
      </SwitchRow>
    </div>
  );
}

// A labelled group of search results, headed as the category flyout's own groups are.
function ResultGroup({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    // Marked for the rail's jump links (PaletteCategoryRail `matchGroups`).
    <section aria-label={title} data-result-group={id} className="flex flex-col gap-1.5">
      <h4 className="flex items-center gap-2 px-1 pt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        {title}
        <span aria-hidden className="h-px flex-1 bg-slate-100 dark:bg-slate-800" />
      </h4>
      {children}
    </section>
  );
}

/** The palette's Icons category, made once per editor at module scope. */
export function createIconsCategoryTab({
  PaletteCategoryBrowser,
  IconGrid,
  TechGrid,
  BrandGrid,
  StickerGrid,
  iconBrowseGroups,
  techBrowseGroups,
  brandBrowseGroups,
  stickerBrowseGroups,
  dropAsShape = false,
}: IconsCategoryDeps) {
  function IconsCategoryTab({
    addIcon,
    addTechIcon,
    addSticker,
    query,
    setQuery,
    iconResults,
    stickerResults,
    sides = ICONS_SIDES,
    loading = false,
    leaveOut,
  }: {
    addIcon: (iconId: string) => void;
    // Adds a Tech or a Brands mark: both are the same standalone coloured-mark element.
    addTechIcon: (iconId: string) => void;
    addSticker: (stickerId: string) => void;
    // The one query all four catalogues are searched with.
    query: string;
    setQuery: (q: string) => void;
    // Every icon and every sticker matching it, each across all its groups. The Tech and Brands marks are searched
    // here, from the shared catalogues.
    iconResults: IconDef[];
    stickerResults: StickerDef[];
    // The sides this surface offers, in the switch's order: all four on every palette (Work Tracker 1910). A surface
    // that can place only line art (livedesign's 3D model page, where an icon becomes an outlined part) passes
    // ['icons'] and shows no switch.
    sides?: readonly IconsSide[];
    // The icon catalogues' chunk (the line art, the stickers and the Tech marks) is still loading (useIconCatalogs).
    loading?: boolean;
    // Icon groups this palette has no use for, by id (a 3D model page leaves out Animated: a print cannot move).
    leaveOut?: readonly string[];
  }) {
    const stored = useIconsSide();
    const override = useContext(IconsSideOverride);
    const wanted = override ?? stored;
    const side: IconsSide = sides.includes(wanted) ? wanted : (sides[0] ?? 'icons');
    const offers = (s: IconsSide) => sides.includes(s);
    const switchable = sides.length > 1;
    const q = query.trim();
    const searching = q !== '';
    // The Brands marks are a chunk of their own: fetched only when the side is shown or a search is typed, so the
    // category adds nothing to first load (docs/specs/010-palette/brand-icons.md "Loading").
    const brandsLoaded = useBrandIcons(offers('brands') && (side === 'brands' || searching));
    const browse = SIDE_BROWSE[side];
    // Built from the loaded flags, not only called: the React Compiler caches a call with no reactive inputs, and kept
    // the empty groups of the first render (chunk in flight) after the marks landed.
    const all: BrowserCategory<Entry>[] =
      side === 'stickers'
        ? stickerBrowseGroups()
        : side === 'tech'
          ? loading
            ? []
            : techBrowseGroups()
          : side === 'brands'
            ? brandsLoaded
              ? brandBrowseGroups()
              : []
            : iconBrowseGroups();
    const categories = leaveOut?.length ? all.filter((c) => !leaveOut.includes(c.id)) : all;
    // Every side's matches, in the switch's order; a side this surface does not offer finds nothing.
    const search = (): Entry[] => [
      ...(offers('icons') ? iconResults : []),
      ...(offers('tech') && !loading ? searchTechIcons(q, 'all') : []),
      ...(offers('brands') && brandsLoaded ? searchBrandIcons(q) : []),
      ...(offers('stickers') ? stickerResults : []),
    ];
    const grid = (s: IconsSide, items: Entry[], bounded?: boolean): ReactNode => {
      switch (s) {
        case 'tech':
          return (
            <TechGrid icons={items.filter(isTech)} addTechIcon={addTechIcon} bounded={bounded} />
          );
        case 'brands':
          return (
            <BrandGrid icons={items.filter(isBrand)} addBrandIcon={addTechIcon} bounded={bounded} />
          );
        case 'stickers':
          return (
            <StickerGrid
              stickers={items.filter(isSticker)}
              addSticker={addSticker}
              bounded={bounded}
            />
          );
        default:
          return <IconGrid icons={items.filter(isIcon)} addIcon={addIcon} bounded={bounded} />;
      }
    };
    // A search's hits by side, in the switch's order; a side with no match is left out.
    const bySide = (items: Entry[]) => {
      const found: Record<IconsSide, Entry[]> = {
        icons: items.filter(isIcon),
        tech: items.filter(isTech),
        brands: items.filter(isBrand),
        stickers: items.filter(isSticker),
      };
      return sides.filter((s) => found[s].length > 0).map((s) => ({ side: s, items: found[s] }));
    };
    const renderItems = (items: Entry[]): ReactNode => {
      if (!searching || !switchable) return grid(side, items);
      // Every catalogue answers a search, each group under its side's name.
      return (
        <div className="flex flex-col gap-3">
          {bySide(items).map(({ side: s, items: found }) => (
            <ResultGroup key={s} id={s} title={SIDE_BROWSE[s].root}>
              {grid(s, found, false)}
            </ResultGroup>
          ))}
        </div>
      );
    };
    return (
      <PaletteCategoryBrowser<Entry>
        // Each side keeps its own open group (BrowseMemory, by root) and its own breadcrumb.
        key={side}
        root={browse.root}
        categories={categories}
        // The parent already searched the icons and stickers for this query; the marks are searched here.
        search={search}
        renderItems={renderItems}
        query={query}
        onQueryChange={setQuery}
        searchInput={
          // The placeholder is just "Search…"; the box's name still says what it searches.
          switchable
            ? {
                placeholder: 'Search…',
                ariaLabel: 'Search icons, tech, brands and stickers',
                clearAriaLabel: 'Clear the icon, tech, brand and sticker search',
                clearDescription: 'Clear the search over icons, tech, brands and stickers.',
              }
            : {
                placeholder: 'Search…',
                ariaLabel: 'Search icons',
                clearAriaLabel: 'Clear icon search',
                clearDescription: 'Clear the icon search query.',
              }
        }
        telemetry={browse.telemetry}
        // The groups' rail is named for the side ("tech groups"); a search over all four says so when it misses.
        things={searching && switchable ? 'icons, tech, brands or stickers' : browse.things}
        // The Tech marks ride the icon catalogues' chunk; the Brands marks their own, which a search does not wait
        // for: the other groups answer at once and the Brands group joins them as it lands.
        loading={side === 'brands' && !searching ? !brandsLoaded : loading}
        loadingMessage={browse.loading}
        itemsFooter={dropAsShape && side === 'icons' ? <DropAsShapeRow /> : undefined}
        // While a search is typed the rail lists the four result groups, not the side's own groups, so it matches the
        // results (canvas-and-palette.md "Icons category").
        matchGroups={
          switchable
            ? (items) =>
                bySide(items).map(({ side: s, items: found }) => ({
                  id: s,
                  label: SIDE_BROWSE[s].root,
                  count: found.length,
                }))
            : undefined
        }
        searchAccessory={
          switchable ? (
            <PaletteDropdown
              ariaLabel="Browse"
              value={side}
              onChange={(id) => setIconsSide(id as IconsSide)}
              options={SIDES.filter((o) => offers(o.id as IconsSide))}
              // A dropdown like the mode switch (Thomas, 2026-12-18), in the strip's dropdown tint; left of the
              // search, and on a phone above it.
              variant="toolbar"
              autoHeight
            />
          ) : undefined
        }
      />
    );
  }

  return { IconsCategoryTab };
}
