import type { ReactNode } from 'react';
import type { BrandIconDef } from '@liveworkspace/icons';
import { BRAND_GROUPS, brandTileLabel, searchBrandIcons } from '../../lib/brand-icons';
import { useBrandIcons } from '../../hooks/ui/useBrandIcons';
import type { TechPickerDeps } from './TechPickerTab';
import { markTileGrid } from './TechPickerTab';
import type { BrowserCategory } from './category-browser-types';

/** The palette's Brands tab and its browse groups (docs/specs/010-palette/brand-icons.md), made once per editor at
 *  module scope from the same parts as its Technology tab: a Brands mark is the same icon element, dragged with the
 *  same drag type and drawn by the same artwork. */
export function createBrandPickerTab({
  dndMime,
  IconButton,
  TechIconArt,
  PaletteCategoryBrowser,
}: TechPickerDeps) {
  const CATEGORY_TILE_PX = 18;

  // The browse's groups, also the Toolbar strip's tiles for the category. A group's artwork is its first mark, so the
  // tile carries a real brand's colours. Empty until the Brands chunk lands.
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

  // The Brands tab: the everyday SaaS tools browsed by group, using the same drill-in navigation as Icons and
  // Technology, searched by name and alias. Opening it is what fetches the marks (useBrandIcons), so an editor that
  // never shows a brand never downloads one.
  function BrandPickerTab({
    addBrandIcon,
    query,
    setQuery,
  }: {
    addBrandIcon: (iconId: string) => void;
    query: string;
    setQuery: (q: string) => void;
  }): ReactNode {
    const loaded = useBrandIcons(true);
    // Built from `loaded`, not only called: the React Compiler caches a call with no reactive inputs, and kept the
    // empty groups of the first render (chunk in flight) after the marks landed.
    const categories = loaded ? brandBrowseGroups() : [];
    return (
      <PaletteCategoryBrowser
        root="Brands"
        categories={categories}
        search={(q) => searchBrandIcons(q)}
        renderItems={(icons) => grid(icons, addBrandIcon)}
        query={query}
        onQueryChange={setQuery}
        searchInput={{
          placeholder: 'Search brands',
          ariaLabel: 'Search brand icons',
          clearAriaLabel: 'Clear brand search',
          clearDescription: 'Clear the brand search query.',
        }}
        telemetry={{ openedType: 'BrandGroup', searchedType: 'BrandSearch' }}
        things="brand icons"
        loading={!loaded}
        loadingMessage="Loading brands…"
      />
    );
  }

  return { BrandPickerTab, brandBrowseGroups };
}
