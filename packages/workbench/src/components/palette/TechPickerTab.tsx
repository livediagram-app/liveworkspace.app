import type { ReactNode } from 'react';
import type { ColouredMarkDef } from '@liveworkspace/icons';
import { TECH_PROVIDERS, searchTechIcons, type TechIconDef } from '../../lib/tech-icons';
import type { BrowserCategory, PaletteIconButtonProps } from './category-browser-types';

// What an editor hands the Tech and Brands sides: its coloured-mark drag type (`TECH_ICON_DND_MIME` in its
// `lib/dnd-mime.ts`), its palette IconButton and its brand-mark artwork.
export type TechPickerDeps = {
  dndMime: string;
  IconButton: (props: PaletteIconButtonProps) => ReactNode;
  TechIconArt: (props: { iconId: string | undefined; sizePx: number }) => ReactNode;
};

/** The Icons category's Tech side (docs/specs/010-palette/technology-icons.md): its grid and its browse groups, made
 *  once per editor at module scope. The category itself (IconsCategoryTab) browses and searches them. */
export function createTechPickerTab({ dndMime, IconButton, TechIconArt }: TechPickerDeps) {
  // Rendered tile size; TechIconArt weights its glyph for it.
  const CATEGORY_TILE_PX = 18;
  const grid = markTileGrid({ dndMime, IconButton, TechIconArt });

  // The Tech side's groups, also the Toolbar strip's tiles for it. A provider is a group. Its artwork is its first
  // mark, so the tile carries the brand's own colours rather than a generic glyph.
  function techBrowseGroups(): BrowserCategory<TechIconDef>[] {
    return TECH_PROVIDERS.map((provider) => {
      const items = searchTechIcons('', provider.id);
      const first = items[0];
      return {
        id: provider.id,
        label: provider.label,
        // No description: "AWS" and "Azure" are the whole answer.
        icon: first ? (
          <svg width={CATEGORY_TILE_PX} height={CATEGORY_TILE_PX} viewBox="0 0 24 24" aria-hidden>
            <TechIconArt iconId={first.id} sizePx={CATEGORY_TILE_PX} />
          </svg>
        ) : null,
        items,
      };
    });
  }

  // A grid of Tech marks, three to a row with captions; clicking one drops it as a fixed-colour mark, and each also
  // drags. `bounded` caps it at its own scroll height, as the Icons and Stickers grids do.
  function TechGrid({
    icons,
    addTechIcon,
    bounded = true,
  }: {
    icons: TechIconDef[];
    addTechIcon: (iconId: string) => void;
    bounded?: boolean;
  }) {
    return grid(icons, addTechIcon, bounded);
  }

  return { TechGrid, techBrowseGroups };
}

/** The grid a coloured-mark side (Tech, Brands) shows a group or a search in: each mark a tile that adds it on click
 *  and drags onto the canvas. */
export function markTileGrid({
  dndMime,
  IconButton,
  TechIconArt,
  label = (icon) => `Add ${icon.label}`,
}: TechPickerDeps & {
  // A tile's accessible name: "Add AWS Lambda" by default; Brands passes brandTileLabel.
  label?: (icon: ColouredMarkDef) => string;
}) {
  const ITEM_TILE_PX = 22;
  // `bounded` caps the grid at its own scroll height; the Icons category's grouped search results leave it to the pane.
  return function MarkTileGrid(
    icons: ColouredMarkDef[],
    add: (iconId: string) => void,
    bounded = true,
  ) {
    return (
      // Three per row (two fewer than the line-art Icons grid) so each tile
      // is big enough to read the brand glyph + caption — the brand glyphs
      // aren't self-explanatory the way a labelled line icon's shape is, so
      // the name sits beneath each one.
      <div
        className={`grid grid-cols-3 justify-items-stretch gap-1 overflow-x-hidden ${bounded ? 'max-h-72 overflow-y-auto' : ''}`}
      >
        {icons.map((icon) => (
          <IconButton
            key={icon.id}
            label={label(icon)}
            caption={icon.short ?? icon.label}
            description="Click to add, or drag onto the canvas."
            onClick={() => add(icon.id)}
            noTint
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(dndMime, icon.id);
              e.dataTransfer.effectAllowed = 'copy';
            }}
          >
            <svg width={ITEM_TILE_PX} height={ITEM_TILE_PX} viewBox="0 0 24 24" aria-hidden>
              <TechIconArt iconId={icon.id} sizePx={ITEM_TILE_PX} />
            </svg>
          </IconButton>
        ))}
      </div>
    );
  };
}
