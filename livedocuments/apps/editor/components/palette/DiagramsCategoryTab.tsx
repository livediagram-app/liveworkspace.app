'use client';

import { useEffect, useState } from 'react';
import { createDiagramsGalleryTab } from '@liveworkspace/workbench/components/palette/DiagramsGalleryTab';
import { useAppearance } from '@/hooks/ui/useAppearance';
import type { PendingDraw } from '@/lib/draw-mode';
import { conceptPreviews } from '@/lib/editor-deferred-code';
import { setPaletteDragPreview } from '@/lib/palette-drag-preview';
import { PaletteCategoryBrowser } from './PaletteCategoryBrowser';
import { useDiagramPreviewLook } from './diagram-preview-look';
import { tileDisplayName, type PaletteTileDef } from './palette-tile-defs';
import { tileDragStart } from './palette-tile-drag';
import { rankTiles } from './palette-tile-search';
import { tileActive, tileHandler, visibleTiles, type PaletteTileActions } from './PaletteTileGrid';

// The palette's Concepts category as a gallery of previews (docs/specs/010-palette/palette-top-level-categories.md
// "Concepts is a gallery of previews", Work Tracker 1955): Layers, Process and Relationships down the rail (a row of
// chips on a phone), and the open group's graphics as cards two across, each showing exactly what it places, drawn by
// the builder that places it (lib/diagram-previews) in this tab's look. The gallery is every editor's
// (DiagramsGalleryTab, livediagram's Diagrams since Work Tracker 1922); the groups, the cards' press, drag and
// pictures are this editor's.

/** The gallery's groups, in the rail's order: the id each is remembered by, its name, its rail glyph's tile and the
 *  tiles it holds. A tile none names (a new concept graphic) joins a last group under the category's name. */
export const CONCEPTS_GROUPS = [
  {
    id: 'layers',
    title: 'Layers',
    glyphTile: 'concepts:pyramid',
    tiles: ['concepts:layer-stack', 'concepts:pyramid', 'concepts:onion'],
  },
  {
    id: 'process',
    title: 'Process',
    glyphTile: 'concepts:chevrons',
    tiles: ['concepts:funnel', 'concepts:chevrons', 'tools:timeline', 'tools:sankey'],
  },
  {
    id: 'relationships',
    title: 'Relationships',
    glyphTile: 'concepts:hub',
    tiles: ['concepts:cycle', 'concepts:hub'],
  },
] as const;

// The group last opened, kept in this browser: Layers the first time, then the group last used.
export const CONCEPTS_GROUP_KEY = 'palette:concepts-group';

/** The card's picture for a tile, in the active tab's look and the viewer's half. The pictures' code (their builder
 *  and the export's renderer) loads on the gallery's first opening, if the idle prefetch has not brought it in
 *  already (editor-deferred-code); until then a card shows its glyph. */
function useDiagramPreview() {
  const look = useDiagramPreviewLook();
  const { appearance } = useAppearance();
  const [previews, setPreviews] = useState(conceptPreviews.current);
  useEffect(() => {
    if (!previews) void conceptPreviews.load().then(setPreviews);
  }, [previews]);
  return (def: PaletteTileDef) =>
    previews?.hasDiagramPreview(def.action)
      ? previews.diagramPreview(def.id, def.action, look, appearance)
      : null;
}

export const { PaletteDiagramsTab, diagramsGalleryGroups } = createDiagramsGalleryTab<
  PaletteTileDef,
  PaletteTileActions,
  PendingDraw
>({
  PaletteCategoryBrowser,
  root: 'Concepts',
  things: 'concept graphics',
  thing: 'concept graphic',
  storageKey: CONCEPTS_GROUP_KEY,
  groups: CONCEPTS_GROUPS,
  search: rankTiles,
  visible: (tiles, actions) => visibleTiles(tiles, actions.hasImage),
  name: tileDisplayName,
  active: tileActive,
  press: tileHandler,
  dragStart: (def) => tileDragStart(def.action),
  dragEnd: () => setPaletteDragPreview(null),
  usePreview: useDiagramPreview,
});
