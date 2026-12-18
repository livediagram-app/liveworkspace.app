'use client';

import { useState, type ReactNode } from 'react';
import { paletteRank } from '@liveworkspace/icons';
import type { BrowserCategory, CategoryBrowser } from './category-browser-types';
import { ResultGroup } from './PaletteResultGroup';
import { tileCaption } from './tile-caption';
import { PaletteSideSwitch } from './PaletteSideSwitch';
import {
  SHAPES_SIDE_DEFS,
  setShapesSide,
  shapesBySide,
  shapesSideOf,
  shownShapesSide,
  useShapesSide,
  type ShapesSide,
} from './shapes-sides';

// The palette's Shapes category as a gallery (docs/specs/008-canvas/canvas-and-palette.md "Shapes category", Work
// Tracker 1918): the Icons category's frame, its search with a side switch beside it (Basic | Flowchart | BPMN |
// Other, shapes-sides), and the side's shapes under it. One search looks through every side, its results in labelled
// groups in the switch's order. A side with no shape on this palette (BPMN outside livediagram) is not offered, and a
// palette with one side shows no switch.

const LABEL: Readonly<Record<ShapesSide, string>> = Object.fromEntries(
  SHAPES_SIDE_DEFS.map((s) => [s.value, s.label]),
) as Record<ShapesSide, string>;

/** A tile as the gallery reads it: its id (which side it is on) and its words (what a search matches). */
export type ShapeGalleryTile = {
  id: string;
  label: string;
  caption?: string | undefined;
  description: string;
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

/** The palette's Shapes category, made once per editor at module scope with its browse. */
export function createShapesCategoryTab({
  PaletteCategoryBrowser,
}: {
  PaletteCategoryBrowser: CategoryBrowser;
}) {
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
    const [query, setQuery] = useState('');
    const wanted = useShapesSide();
    const bySide = shapesBySide(tiles);
    const shown = shownShapesSide(bySide, wanted);
    const switchable = bySide.length > 1;
    const searching = query.trim() !== '';
    // One group, the side's shapes: the browse shows them straight away, with no groups to pick between.
    const categories: BrowserCategory<T>[] = shown
      ? [{ id: shown.side, label: LABEL[shown.side], icon: null, items: shown.tiles }]
      : [];
    // A search's hits by side, in the switch's order, each side's in rank order; a side with no match is left out.
    const groupsOf = (items: T[]) =>
      bySide
        .map(({ side }) => ({ side, items: items.filter((t) => shapesSideOf(t.id) === side) }))
        .filter((g) => g.items.length > 0);
    const renderItems = (items: T[]): ReactNode => {
      if (!searching || !switchable) return renderTiles(items);
      return (
        <div className="flex flex-col gap-3">
          {groupsOf(items).map(({ side, items: found }) => (
            <ResultGroup key={side} id={side} title={LABEL[side]}>
              {renderTiles(found)}
            </ResultGroup>
          ))}
        </div>
      );
    };
    return (
      <PaletteCategoryBrowser<T>
        // One browse across sides (not keyed by side), so its pane eases from one side's height to the next; the rail
        // takes a new side's pane back to the top.
        root="Shapes"
        categories={categories}
        search={(q) =>
          search(
            q,
            bySide.flatMap((s) => s.tiles),
          )
        }
        renderItems={renderItems}
        query={query}
        onQueryChange={setQuery}
        searchInput={{
          placeholder: 'Search…',
          ariaLabel: 'Search shapes',
          clearAriaLabel: 'Clear the shape search',
          clearDescription: 'Clear the search over every shape.',
        }}
        telemetry={{ openedType: 'ShapeGroup', searchedType: 'ShapeSearch' }}
        things="shapes"
        searchAccessory={
          switchable && shown ? (
            <PaletteSideSwitch<ShapesSide>
              value={shown.side}
              onChange={setShapesSide}
              options={SHAPES_SIDE_DEFS.filter((d) => bySide.some((s) => s.side === d.value))}
            />
          ) : undefined
        }
      />
    );
  }

  return { ShapesCategoryTab };
}
