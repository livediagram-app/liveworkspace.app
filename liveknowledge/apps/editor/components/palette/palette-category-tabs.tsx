'use client';

// The palette's category tabs for one editor mode: each category of the mode's layout
// (palette-layouts) with the body it swaps in. Lifted out of the old CommandPalette, which was 562 lines with this inline as
// its largest single expression.
//
// A function rather than a const because Icons (which holds the stickers too) is a SEARCHABLE catalogue
// whose body needs its query, results and add-handlers. The rest need only the shared pendingDraw + tile
// actions, so the Icons deps arrive as their own small bundle instead of loose parameters.
//
// Order IS layout: the category bar draws the categories in the layout's order, with a divider
// where `group` (the band) changes.

import { IconsCategoryTab } from '@/components/palette/IconsCategoryTab';
import { BrandPickerTab } from '@/components/palette/BrandPickerTab';
import { PaletteWriteTab, PaletteShapesTab } from '@/components/palette/palette-create-tabs';
import type { ComponentProps } from 'react';
import type { PendingDraw } from '@/lib/draw-mode';
import { PaletteTileGrid, type PaletteTileActions } from '@/components/palette/PaletteTileGrid';
import type { ResolvedPaletteCategory } from './palette-layouts';

// Deps are named exactly as the tab bodies' own props, and typed off those
// components, so the array below is verbatim from where it used to live and
// cannot drift from what each body actually accepts.
type IconDeps = Pick<
  ComponentProps<typeof IconsCategoryTab>,
  'addIcon' | 'addSticker' | 'iconResults' | 'stickerResults' | 'loading'
> & {
  // The Icons category's one query, over its icons and its stickers.
  iconQuery: string;
  setIconQuery: (q: string) => void;
};
// The Brands category (docs/specs/010-palette/brand-icons.md): its query. A mark places through addIcon, which keeps
// a coloured mark standalone.
type BrandDeps = { brandQuery: string; setBrandQuery: (q: string) => void };

export function paletteCategoryTabs(
  deps: {
    // The mode's palette layout, resolved (paletteCategoriesFor).
    categories: ResolvedPaletteCategory[];
    pendingDraw: PendingDraw | null | undefined;
    tileActions: PaletteTileActions;
  } & IconDeps &
    BrandDeps,
) {
  const {
    categories,
    pendingDraw,
    tileActions,
    addIcon,
    iconQuery,
    setIconQuery,
    iconResults,
    loading: iconCatalogsLoadedInverse,
    addSticker,
    stickerResults,
    brandQuery,
    setBrandQuery,
  } = deps;
  // The Icons body takes `loading`; the caller holds the loaded flag.
  const iconCatalogsLoaded = !iconCatalogsLoadedInverse;
  // The body each category of the mode's layout swaps in. Which categories, in what order, under
  // what name and holding which tiles is the layout's call (palette-layouts, resolved by the
  // caller); a body decides only how its tiles are presented. A category with no body of its own
  // (one a layout adds) is a plain tile grid.
  const tab = { pendingDraw, actions: tileActions };
  const bodyFor = (c: ResolvedPaletteCategory): React.ReactNode => {
    const tiles = c.tiles ?? [];
    switch (c.id) {
      case 'icons':
        return (
          <IconsCategoryTab
            addIcon={addIcon}
            addSticker={addSticker}
            query={iconQuery}
            setQuery={setIconQuery}
            iconResults={iconResults}
            stickerResults={stickerResults}
            stickers={!!c.stickers}
            loading={!iconCatalogsLoaded}
          />
        );
      case 'brands':
        return (
          <BrandPickerTab addBrandIcon={addIcon} query={brandQuery} setQuery={setBrandQuery} />
        );
      case 'shapes':
        return <PaletteShapesTab {...tab} tiles={tiles} />;
      case 'write':
        return <PaletteWriteTab {...tab} tiles={tiles} />;
      default:
        return <PaletteTileGrid {...tab} tiles={tiles} />;
    }
  };
  return categories.map((c) => ({ ...c, content: bodyFor(c) }));
}
