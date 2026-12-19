'use client';

import type { FocusEvent, PointerEvent, ReactNode } from 'react';
import { paletteRank } from '@liveworkspace/icons';
import type { CategoryBrowser } from './category-browser-types';
import { PointerWords } from './PointerWords';
import { createPreviewGalleryTab, type PreviewGalleryGroup } from './PreviewGalleryTab';
import { tileCaption } from './tile-caption';
import { SHAPES_SIDE_DEFS, setShapesSide, shapesBySide, useShapesSide } from './shapes-sides';

// The palette's Shapes category as a gallery (docs/specs/008-canvas/canvas-and-palette.md "Shapes category", Work
// Trackers 1918 and 1956): the Icons and Diagrams galleries' shape, on their shared rail shell (PreviewGalleryTab over
// PaletteCategoryRail). Its sides, the common notations (Basic, Flowchart, BPMN, UML, Entity Relationship and on to
// Other, shapes-sides, Work Tracker 1965), run down the left rail, each its glyph, name and count (a swiping row of
// chips on a phone); the open side's shapes are the editor's picture tiles on the right, a shape two notations use on
// both; one search above looks through every side, the rail counting each side's hits; and a footer names the shape
// under the pointer and its key. Never a segmented control or a row of badges across the top (Thomas, 2026-12-18). A
// side with no shape of its own on this palette (the notations outside livediagram's Diagram mode) is not offered.

/** A tile as the gallery reads it: its id (which side it is on), its words (what a search and the footer read), and
 *  its glyph and key where it has them (the rail's glyph, the footer's key). */
export type ShapeGalleryTile = {
  id: string;
  label: string;
  caption?: string | undefined;
  description: string;
  icon?: ReactNode;
  shortcut?: string | undefined;
};

/** The default search, for an editor without its own: the tile's name first (exact, prefix, anywhere), then its
 *  label and description; ties keep the given order. */
export function rankShapeTiles<T extends ShapeGalleryTile>(
  query: string,
  tiles: readonly T[],
): T[] {
  const q = query.trim();
  if (!q) return [...tiles];
  return tiles
    .map((tile, i) => ({
      tile,
      i,
      rank: paletteRank(q, {
        name: tileCaption(tile.label, tile.caption),
        keywords: `${tile.label} ${tile.description}`,
      }),
    }))
    .filter((r) => r.rank < 4)
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map((r) => r.tile);
}

/** The gallery's groups: each side this palette has shapes on, in the rail's order, its glyph the side's own tile
 *  (shapes-sides `glyph`), else its first. */
export function shapesGalleryGroups<T extends ShapeGalleryTile>(
  tiles: readonly T[],
): PreviewGalleryGroup<T>[] {
  return shapesBySide(tiles).map(({ side, tiles: own }) => {
    const def = SHAPES_SIDE_DEFS.find((d) => d.value === side)!;
    const glyph = own.find((t) => t.id === def.glyph) ?? own[0];
    return { id: side, label: def.label, icon: glyph?.icon ?? null, items: own };
  });
}

/** The tile a pointer or the focus is on, of those shown: the editor's tile is a button named by its label. */
export function shapeTileAt<T extends ShapeGalleryTile>(
  target: EventTarget | null,
  shown: readonly T[],
): T | null {
  if (!(target instanceof Element)) return null;
  const name = target.closest('button')?.getAttribute('aria-label');
  return name ? (shown.find((t) => t.label === name) ?? null) : null;
}

/** The palette's Shapes category, made once per editor at module scope with its browse. */
export function createShapesCategoryTab({
  PaletteCategoryBrowser,
}: {
  PaletteCategoryBrowser: CategoryBrowser;
}) {
  const { PreviewGalleryTab } = createPreviewGalleryTab({ PaletteCategoryBrowser });

  function ShapesCategoryTab<T extends ShapeGalleryTile>({
    tiles,
    renderTiles,
    search = rankShapeTiles,
  }: {
    // The category's tiles in this palette's layout, every side's.
    tiles: readonly T[];
    // The editor's own tiles for a list of them: its grid, its press, drag and tint.
    renderTiles: (tiles: T[]) => ReactNode;
    // The editor's tile search (its ranking by name, then its keywords); rankShapeTiles when it has none.
    search?: (query: string, tiles: readonly T[]) => T[];
  }) {
    const side = useShapesSide();
    return (
      <PreviewGalleryTab<T>
        root="Shapes"
        things="shapes"
        groups={shapesGalleryGroups(tiles)}
        group={side}
        onGroup={(id) => {
          const def = SHAPES_SIDE_DEFS.find((d) => d.value === id);
          if (def) setShapesSide(def.value);
        }}
        search={search}
        // The editor's tiles, told which one the pointer or the focus is on for the footer: they are its own buttons,
        // so the grid hears them as they bubble up rather than each tile being wired for it.
        renderCards={(shown, onHover) => (
          <div
            onPointerOver={(e: PointerEvent) => onHover(shapeTileAt(e.target, shown))}
            onFocus={(e: FocusEvent) => onHover(shapeTileAt(e.target, shown))}
          >
            {renderTiles(shown)}
          </div>
        )}
        footerItem={(tile) => ({
          name: tileCaption(tile.label, tile.caption),
          text: <PointerWords text={tile.description} />,
          shortcut: tile.shortcut,
        })}
        searchInput={{
          placeholder: 'Search…',
          ariaLabel: 'Search shapes',
          clearAriaLabel: 'Clear the shape search',
          clearDescription: 'Clear the search over every shape.',
        }}
        telemetry={{ openedType: 'ShapeGroup', searchedType: 'ShapeSearch' }}
      />
    );
  }

  return { ShapesCategoryTab };
}
