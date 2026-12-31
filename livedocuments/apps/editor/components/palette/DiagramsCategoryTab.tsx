'use client';

import { createConceptsGalleryTab } from '@liveworkspace/workbench/components/palette/DiagramsGalleryTab';
import { useAppearance } from '@/hooks/ui/useAppearance';
import type { PendingDraw } from '@/lib/draw-mode';
import type { PreviewLook } from '@/lib/diagram-previews';
import { conceptPreviews } from '@/lib/editor-deferred-code';
import { setPaletteDragPreview } from '@liveworkspace/document-editor/lib/palette-drag-preview';
import { PaletteCategoryBrowser } from '@liveworkspace/document-editor/components/palette/PaletteCategoryBrowser';
import { useDiagramPreviewLook } from './diagram-preview-look';
import { tileDisplayName, type PaletteTileDef } from './palette-tile-defs';
import { tileDragStart } from './palette-tile-drag';
import { rankTiles } from './palette-tile-search';
import { tileActive, tileHandler, visibleTiles, type PaletteTileActions } from './PaletteTileGrid';

// The palette's Concepts category as a gallery of previews (docs/specs/010-palette/palette-top-level-categories.md
// "Concepts is a gallery of previews", Work Tracker 1955): Layers, Process and Relationships down the rail, the open
// group's graphics as cards two across, each a picture of exactly what it places, drawn by this editor's builder and
// renderer (lib/diagram-previews, loaded on demand) in the tab's look. The gallery, its groups and names are every
// editor's (createConceptsGalleryTab); this binds them to this editor's browse, tiles and pictures.

export {
  CONCEPTS_GROUP_KEY,
  CONCEPTS_GROUPS,
} from '@liveworkspace/workbench/components/palette/DiagramsGalleryTab';

export const { PaletteDiagramsTab, diagramsGalleryGroups } = createConceptsGalleryTab<
  PaletteTileDef,
  PaletteTileActions,
  PendingDraw,
  PreviewLook,
  ReturnType<typeof useAppearance>['appearance']
>({
  PaletteCategoryBrowser,
  search: rankTiles,
  visible: (tiles, actions) => visibleTiles(tiles, actions.hasImage),
  name: tileDisplayName,
  active: tileActive,
  press: tileHandler,
  dragStart: (def) => tileDragStart(def.action),
  dragEnd: () => setPaletteDragPreview(null),
  previews: conceptPreviews,
  usePreviewLook: useDiagramPreviewLook,
  useAppearance,
});
