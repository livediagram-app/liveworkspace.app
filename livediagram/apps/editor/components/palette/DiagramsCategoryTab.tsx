'use client';

import type { ReactNode } from 'react';
import { useAppearance } from '@livediagram/ui';
import { createPaletteSides } from '@liveworkspace/workbench/components/palette/palette-sides';
import {
  createPreviewGalleryTab,
  PreviewCard,
  PreviewCardGrid,
} from '@liveworkspace/workbench/components/palette/PreviewGalleryTab';
import { PointerWords } from '@liveworkspace/workbench/components/palette/PointerWords';
import { TILE_HINT } from '@liveworkspace/workbench/components/palette/category-flyout-items';
import { useCoarsePointer } from '@liveworkspace/workbench/hooks/ui/useCoarsePointer';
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
// builder that places it (lib/diagram-previews) in this tab's look. The shell is every editor's
// (PreviewGalleryTab); the groups, the cards' press, drag and pictures are this editor's.

const { PreviewGalleryTab } = createPreviewGalleryTab({ PaletteCategoryBrowser });

/** The gallery's groups, in the rail's order: the tile that starts each in the Diagrams layout, its rail glyph's
 *  tile, and the id it is remembered by. */
export const DIAGRAMS_GROUPS = [
  { id: 'structures', title: 'Structures', glyphTile: 'tools:mind-node' },
  { id: 'layers', title: 'Layers', glyphTile: 'concepts:pyramid' },
  { id: 'process', title: 'Process', glyphTile: 'concepts:chevrons' },
  { id: 'relationships', title: 'Relationships', glyphTile: 'concepts:hub' },
] as const;

type DiagramsGroupId = (typeof DIAGRAMS_GROUPS)[number]['id'];

// The group last opened, kept in this browser (palette-sides, as the Shapes side is): Structures the first time,
// then the group last used.
export const DIAGRAMS_GROUP_KEY = 'palette:diagrams-group';
const GROUP_STORE = createPaletteSides<DiagramsGroupId>(
  DIAGRAMS_GROUP_KEY,
  DIAGRAMS_GROUPS.map((g) => g.id),
);

/** The category's tiles as the gallery's groups: its named groups (category-flyout-groups), each with its rail glyph
 *  and remembered id. Tiles the layout leaves unnamed are one group, under the category's name. */
export function diagramsGalleryGroups(tiles: readonly PaletteTileDef[]) {
  return flyoutGroups('concepts', tiles).map((group) => {
    const known = DIAGRAMS_GROUPS.find((g) => g.title === group.title);
    const glyph = tiles.find((t) => t.id === known?.glyphTile) ?? group.tiles[0];
    return {
      id: known?.id ?? group.id,
      label: group.title ?? 'Diagrams',
      icon: glyph?.icon ?? null,
      items: group.tiles,
    };
  });
}

export function PaletteDiagramsTab({
  tiles,
  actions,
  pendingDraw,
}: {
  tiles: PaletteTileDef[];
  actions: PaletteTileActions;
  pendingDraw: PendingDraw | null | undefined;
}) {
  const group = GROUP_STORE.useSide();
  const coarse = useCoarsePointer();
  const groups = diagramsGalleryGroups(visibleTiles(tiles, actions.hasImage));
  return (
    <PreviewGalleryTab<PaletteTileDef>
      root="Diagrams"
      things="diagrams"
      groups={groups}
      group={group}
      onGroup={(id) => {
        if (GROUP_STORE.isSide(id)) GROUP_STORE.setSide(id);
      }}
      search={rankTiles}
      renderCards={(items, onHover, sizing) => (
        <PreviewCardGrid>
          {items.map((def, i) => (
            <DiagramCard
              key={def.id}
              def={def}
              index={i}
              actions={actions}
              pendingDraw={pendingDraw}
              onHover={onHover}
              sizing={sizing ?? false}
            />
          ))}
        </PreviewCardGrid>
      )}
      // Its line and what a press does, as the armed banner says it (the card already shows the line; the footer adds
      // how to place it).
      footerItem={(def) => ({
        name: tileDisplayName(def),
        text: <PointerWords text={`${def.blurb ?? def.description}. ${hintFor(coarse)}`} />,
        shortcut: def.shortcut,
      })}
      searchInput={{
        placeholder: 'Search…',
        ariaLabel: 'Search diagrams',
        clearAriaLabel: 'Clear the diagram search',
        clearDescription: 'Clear the search over every diagram.',
      }}
      telemetry={{ openedType: 'DiagramGroup', searchedType: 'DiagramSearch' }}
    />
  );
}

const hintFor = (coarse: boolean) => (coarse ? TILE_HINT.touch : TILE_HINT.click);

/** One diagram's card: its preview, name and line; a press arms it as its tile does, a drag carries it out. */
function DiagramCard({
  def,
  index,
  actions,
  pendingDraw,
  onHover,
  sizing,
}: {
  def: PaletteTileDef;
  index: number;
  actions: PaletteTileActions;
  pendingDraw: PendingDraw | null | undefined;
  onHover: (def: PaletteTileDef | null) => void;
  // Drawn unseen to size the gallery's pane: laid out plainly, no card taking a row.
  sizing: boolean;
}) {
  const look = useDiagramPreviewLook();
  const { appearance } = useAppearance();
  const coarse = useCoarsePointer();
  const disabledReason = def.disabled?.reason;
  const active = tileActive(def, pendingDraw);
  const drag = disabledReason ? undefined : tileDragStart(def.action);
  const name = tileDisplayName(def);
  let picture: ReactNode = (
    <span className="text-slate-500 [&>svg]:h-8 [&>svg]:w-8 dark:text-slate-300">{def.icon}</span>
  );
  let paper = 'transparent';
  let wide = false;
  if (hasDiagramPreview(def.action)) {
    const preview = diagramPreview(def.id, def.action, look, appearance);
    paper = preview.paper;
    wide = preview.wide && !sizing;
    picture = (
      <img
        src={preview.src}
        alt=""
        draggable={false}
        decoding="async"
        className="absolute inset-0 h-full w-full object-contain p-1 transition-transform duration-micro group-hover:scale-[1.03] motion-reduce:transition-none"
      />
    );
  }
  return (
    <PreviewCard
      index={index}
      wide={wide}
      preview={picture}
      paper={paper}
      name={name}
      blurb={<PointerWords text={def.blurb ?? def.description} />}
      shortcut={def.shortcut}
      active={active}
      disabled={!!disabledReason}
      // Walked by the flyout's arrow keys, and focused first when it opens from the keyboard.
      data-flyout-item=""
      // Named as it reads on the card, described by what a press does (a press arms it, Work Tracker 1798).
      aria-label={name}
      aria-description={disabledReason ? undefined : hintFor(coarse)}
      aria-pressed={active || undefined}
      aria-disabled={disabledReason ? true : undefined}
      title={disabledReason}
      onClick={disabledReason ? undefined : tileHandler(def, actions, pendingDraw)}
      draggable={drag !== undefined || undefined}
      onDragStart={drag}
      onDragEnd={() => setPaletteDragPreview(null)}
      onPointerEnter={() => onHover(def)}
      onFocus={() => onHover(def)}
    />
  );
}
