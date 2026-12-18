import type { BrandIconDef } from '@liveworkspace/icons';
import { BRAND_GROUPS, brandTileLabel, searchBrandIcons } from '../../lib/brand-icons';
import type { TechPickerDeps } from './TechPickerTab';
import { markTileGrid } from './TechPickerTab';
import type { BrowserCategory } from './category-browser-types';

/** The Icons category's Brands side (docs/specs/010-palette/brand-icons.md): its grid and its browse groups, made once
 *  per editor at module scope from the same parts as its Tech side: a Brands mark is the same icon element, dragged
 *  with the same drag type and drawn by the same artwork. The category (IconsCategoryTab) fetches the marks when the
 *  side is shown or a search is typed (useBrandIcons), so an editor that never shows a brand never downloads one. */
export function createBrandPickerTab({ dndMime, IconButton, TechIconArt }: TechPickerDeps) {
  const CATEGORY_TILE_PX = 18;

  // The side's groups, also the Toolbar strip's tiles for it. A group's artwork is its first mark, so the tile carries
  // a real brand's colours. Empty until the Brands chunk lands.
  function brandBrowseGroups(): BrowserCategory<BrandIconDef>[] {
    return BRAND_GROUPS.map((group) => {
      const items = searchBrandIcons('', group.id);
      const first = items[0];
      return {
        id: group.id,
        label: group.label,
        icon: first ? (
          <svg width={CATEGORY_TILE_PX} height={CATEGORY_TILE_PX} viewBox="0 0 24 24" aria-hidden>
            <TechIconArt iconId={first.id} sizePx={CATEGORY_TILE_PX} />
          </svg>
        ) : null,
        items,
      };
    });
  }

  const grid = markTileGrid({
    dndMime,
    IconButton,
    TechIconArt,
    label: (icon) => brandTileLabel(icon.label),
  });

  // A grid of Brands marks, each named for its mark ("Add Jira Logo") and captioned with the brand's name.
  function BrandGrid({
    icons,
    addBrandIcon,
    bounded = true,
  }: {
    icons: BrandIconDef[];
    addBrandIcon: (iconId: string) => void;
    bounded?: boolean;
  }) {
    return grid(icons, addBrandIcon, bounded);
  }

  return { BrandGrid, brandBrowseGroups };
}
