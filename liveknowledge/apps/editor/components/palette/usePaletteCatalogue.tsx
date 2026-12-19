import { useState } from 'react';
import type { PaletteTileActions } from '@/components/palette/PaletteTileGrid';
import { getLineArtIconCatalog } from '@liveworkspace/workbench/lib/icons';
import { searchStickers } from '@liveworkspace/workbench/lib/stickers';
import { useIconCatalogs } from '@liveworkspace/workbench/hooks/ui/useIconCatalogs';
import { useBrandIcons } from '@liveworkspace/workbench/hooks/ui/useBrandIcons';
import type { PaletteProps } from './palette.types';
import { paletteCategoryTabs } from './palette-category-tabs';
import type { PaletteAddHandlers } from './palette-add-handlers';
import { paletteCategoriesFor } from './palette-layouts';
import type { AddShapeOptions } from '@/lib/draw-mode';

// Everything a palette SURFACE needs that isn't how it is drawn: the tile
// add-handler bundle, the category catalogue with each category's body, and the
// Icons catalogue's search state.
// The strip (docs/specs/007-editor/toolbar-layout.md), its category flyouts and its Search all read
// from this one catalogue, so they never drift apart.
//
// `onTileUsed` is the host's hook into "a tile was used": the strip closes
// its open flyout or Search. Every add-handler calls it, so a tile behaves the same
// from any category and any surface.
type Deps = Pick<PaletteProps, 'pendingDraw' | 'onTileUsed'> & PaletteAddHandlers;

export function usePaletteCatalogue({
  onAddShape,
  onAddIcon,
  onAddSticker,
  onAddText,
  onAddSticky,
  onCancelDraw,
  pendingDraw,
  onTileUsed,
}: Deps) {
  // Close a popover palette after adding a shape / tool so the user can draw
  // immediately without dismissing it manually.
  // `opts` is the creation-time choice for the kinds that have one: which
  // variant (a Funnel, the Callout card). It has to be forwarded rather than dropped.
  const armed = (fn: () => void) => () => {
    fn();
    onTileUsed?.();
  };
  const addShape = (kind: import('@liveknowledge/document').ShapeKind, opts?: AddShapeOptions) =>
    armed(() => onAddShape(kind, opts))();
  // Icons and stickers arm the draw gesture too (they ride the
  // shape intent carrying the glyph id).
  const addIcon = (iconId: string) => armed(() => onAddIcon(iconId))();
  const addSticker = (stickerId: string) => armed(() => onAddSticker(stickerId))();
  const addText = (preset?: import('@liveknowledge/document').TextPresetId) =>
    armed(() => onAddText(preset))();
  const addSticky = armed(onAddSticky);
  // The add-handler bundle every catalogue-driven tile grid consumes
  // (palette-tile-defs). All handlers above already wrap the mobile-close /
  // draw-armed behaviour, so a tile behaves the same from any tab.
  const tileActions: PaletteTileActions = {
    addShape,
    addText,
    addSticky,
    addSticker,
    addIcon,
    cancelDraw: onCancelDraw,
  };
  // Icon-picker search query (Icons tab). Filters the catalogue
  // by label / keyword as the user types.
  const [iconQuery, setIconQuery] = useState('');
  // Both icon catalogues load as one async chunk (lib/icon-registry.ts).
  // Subscribing here re-renders the palette when the data lands, so the two
  // result lists below re-derive from the populated catalogue; until then
  // they're empty and the picker tabs show a brief "Loading icons" note
  // (via `iconCatalogsLoaded`) instead of a false "no matches".
  const iconCatalogsLoaded = useIconCatalogs();
  // Search hits across the WHOLE line-art catalogue — the tab browses by
  // category (docs/specs/010-palette/palette-category-browse.md) rather than filtering by one, so narrowing here would
  // make a search silently miss the categories you weren't looking at. It is
  // the line-art half specifically: stickers share the catalogue but have
  // their own category (docs/specs/010-palette/stickers.md), and showing them in both would be the
  // duplication that move removed.
  const iconResults = getLineArtIconCatalog().filter((i) => {
    const q = iconQuery.trim().toLowerCase();
    if (!q) return true;
    return i.label.toLowerCase().includes(q) || i.keywords.includes(q) || i.id.includes(q);
  });
  // The stickers (docs/specs/010-palette/stickers.md), the Icons category's Stickers side: its one search box
  // looks through both catalogues, so the same query finds them.
  const stickerResults = searchStickers(iconQuery);
  // The Tech and Brands marks are the Icons category's Tech and Brands sides (IconsCategoryTab), searched there with
  // the same query. Subscribed to the Brands chunk without fetching, so the palette re-renders when the marks land
  // (the strip's groups for the Brands side among them) while only that side, or a search, fetches them.
  useBrandIcons(false);
  // Ordered by band (docs/specs/010-palette/palette-top-level-categories.md): the category bar draws a divider
  // where the band changes, so the array IS the bar's order.
  // The one layout (palette-layouts.ts).
  const categories = paletteCategoriesFor();
  const tabs = paletteCategoryTabs({
    categories,
    pendingDraw,
    tileActions,
    addIcon,
    // A Tech mark places as a Brands mark does: addIcon keeps a coloured mark standalone.
    addTechIcon: addIcon,
    iconQuery,
    setIconQuery,
    iconResults,
    loading: !iconCatalogsLoaded,
    addSticker,
    stickerResults,
  });

  return {
    tileActions,
    tabs,
    iconCatalogsLoaded,
  };
}
