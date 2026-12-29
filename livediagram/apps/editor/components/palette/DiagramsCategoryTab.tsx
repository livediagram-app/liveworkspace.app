'use client';

import { useAppearance } from '@livediagram/ui';
import { createDiagramsGalleryTab } from '@liveworkspace/workbench/components/palette/DiagramsGalleryTab';
import type { PendingDraw } from '@/lib/draw-mode';
import { diagramPreview, hasDiagramPreview } from '@/lib/diagram-previews';
import { setPaletteDragPreview } from '@/lib/palette-drag-preview';
import { PaletteCategoryBrowser } from './PaletteCategoryBrowser';
import { flyoutGroups } from './category-flyout-groups';
import { useDiagramPreviewLook } from './diagram-preview-look';
import { tileDisplayName, type PaletteTileDef } from './palette-tile-defs';
import { tileDragStart } from './palette-tile-drag';
import { rankTiles } from './palette-tile-search';
import { tileActive, tileHandler, visibleTiles, type PaletteTileActions } from './PaletteTileGrid';

// The palette's Diagrams category as a gallery of previews (docs/specs/010-palette/palette-top-level-categories.md
// "Diagrams", Work Tracker 1922): Structures, Layers, Process and Relationships down the rail (a row of chips on a
// phone), and the open group's diagrams as cards two across, each showing exactly what it places, drawn by the
// builder that places it (lib/diagram-previews) in this tab's look. The gallery is every editor's
// (DiagramsGalleryTab, Work Tracker 1955); the groups, the cards' press, drag and pictures are this editor's.

/** The gallery's groups, in the rail's order: the tile that starts each in the Diagrams layout, its rail glyph's
 *  tile, and the id it is remembered by. */
export const DIAGRAMS_GROUPS = [
  { id: 'structures', title: 'Structures', glyphTile: 'tools:mind-node' },
  { id: 'layers', title: 'Layers', glyphTile: 'concepts:pyramid' },
  { id: 'process', title: 'Process', glyphTile: 'concepts:chevrons' },
  { id: 'relationships', title: 'Relationships', glyphTile: 'concepts:hub' },
] as const;

// The group last opened, kept in this browser: Structures the first time, then the group last used.
export const DIAGRAMS_GROUP_KEY = 'palette:diagrams-group';

/** The card's picture for a tile, in the active tab's look and the viewer's half. */
function useDiagramPreview() {
  const look = useDiagramPreviewLook();
  const { appearance } = useAppearance();
  return (def: PaletteTileDef) =>
    hasDiagramPreview(def.action) ? diagramPreview(def.id, def.action, look, appearance) : null;
}

export const { PaletteDiagramsTab, diagramsGalleryGroups } = createDiagramsGalleryTab<
  PaletteTileDef,
  PaletteTileActions,
  PendingDraw
>({
  PaletteCategoryBrowser,
  root: 'Diagrams',
  things: 'diagrams',
  thing: 'diagram',
  storageKey: DIAGRAMS_GROUP_KEY,
  groups: DIAGRAMS_GROUPS,
  // Its named groups are the flyout's (category-flyout-groups); tiles the layout leaves unnamed are one group, under
  // the category's name.
  groupsOf: (tiles) => flyoutGroups('concepts', tiles),
  search: rankTiles,
  visible: (tiles, actions) => visibleTiles(tiles, actions.hasImage),
  name: tileDisplayName,
  active: tileActive,
  press: tileHandler,
  dragStart: (def) => tileDragStart(def.action),
  dragEnd: () => setPaletteDragPreview(null),
  usePreview: useDiagramPreview,
});
