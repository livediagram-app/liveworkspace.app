'use client';

import { useEffect, useState, type DragEvent, type ReactNode } from 'react';
import { useCoarsePointer } from '../../hooks/ui/useCoarsePointer';
import type { LazyEngine } from '../../lib/lazy-engine';
import type { CategoryBrowser } from './category-browser-types';
import { TILE_HINT } from './category-flyout-items';
import type { DiagramPreview } from './diagram-previews';
import { createPaletteSides } from './palette-sides';
import { PointerWords } from './PointerWords';
import {
  createPreviewGalleryTab,
  PreviewCard,
  PreviewCardGrid,
  type PreviewGalleryGroup,
} from './PreviewGalleryTab';

// The palette's Diagrams category (Concepts outside livediagram's Diagram mode) as a gallery of previews (livediagram's
// docs/specs/010-palette/palette-top-level-categories.md "Diagrams is a gallery of previews", Work Tracker 1922; the
// other editors' "Concepts is a gallery of previews", Work Tracker 1955): its groups down the rail (a row of chips on a
// phone), and the open group's diagrams as cards two across, each showing exactly what it places, drawn by the editor's
// own builder and renderer (its lib/diagram-previews) in the tab's look. Built once here over the shared gallery
// (PreviewGalleryTab); each editor binds it to its browse, its tiles' press and drag, its search and its pictures.

/** A tile as the gallery reads it: its id and words, its glyph (the rail's, and the card's where it has no picture),
 *  its key, its one line, and why it is refused where it is. */
export type DiagramGalleryTile = {
  id: string;
  label: string;
  description: string;
  icon?: ReactNode;
  shortcut?: string | undefined;
  blurb?: string | undefined;
  disabled?: { reason: string } | undefined;
};

/** One of a gallery's named groups: its remembered id, its name, its rail glyph's tile, and, where the editor names
 *  them, the tiles it holds (else the editor's own grouping says, `groupsOf`). */
export type DiagramGalleryGroupDef = {
  id: string;
  title: string;
  glyphTile: string;
  tiles?: readonly string[];
};

/** A run of the category's tiles under one name (null: unnamed), as an editor's flyout groups split them. */
type TileRun<T> = { id: string; title: string | null; tiles: T[] };

/** The category's tiles split by the groups' own lists, in the groups' order and each group's own; a tile no group
 *  names joins one more group, under `rest`, so a new tile is never lost. A group with no tile here is left out. */
export function runsByGroupTiles<T extends { id: string }>(
  defs: readonly DiagramGalleryGroupDef[],
  tiles: readonly T[],
  rest: string,
): TileRun<T>[] {
  const named = new Set(defs.flatMap((d) => d.tiles ?? []));
  const runs: TileRun<T>[] = defs.map((d) => ({
    id: d.id,
    title: d.title,
    tiles: (d.tiles ?? []).flatMap((id) => tiles.filter((t) => t.id === id)),
  }));
  const others = tiles.filter((t) => !named.has(t.id));
  if (others.length > 0) runs.push({ id: others[0]!.id, title: rest, tiles: others });
  return runs.filter((r) => r.tiles.length > 0);
}

/** The gallery's groups from the runs: each named one with its rail glyph and remembered id; an unnamed run under the
 *  category's name. */
export function galleryGroups<T extends DiagramGalleryTile>(
  defs: readonly DiagramGalleryGroupDef[],
  runs: readonly TileRun<T>[],
  tiles: readonly T[],
  rootLabel: string,
): PreviewGalleryGroup<T>[] {
  return runs.map((run) => {
    const known = defs.find((g) => g.title === run.title);
    const glyph = tiles.find((t) => t.id === known?.glyphTile) ?? run.tiles[0];
    return {
      id: known?.id ?? run.id,
      label: run.title ?? rootLabel,
      icon: glyph?.icon ?? null,
      items: run.tiles,
    };
  });
}

/** The editor's side of the gallery: its browse, groups, search, tiles' press and drag, and pictures. */
export type DiagramsGalleryBinding<T extends DiagramGalleryTile, A, P> = {
  PaletteCategoryBrowser: CategoryBrowser;
  // The category's name ("Diagrams", "Concepts"), for the breadcrumb and an unnamed group; and what it holds, plural
  // and lowercase, for the no-match state and the search's names, and one of them.
  root: string;
  things: string;
  thing: string;
  // Where the group last opened is kept in this browser, and the groups in the rail's order.
  storageKey: string;
  groups: readonly DiagramGalleryGroupDef[];
  // The editor's own split of the tiles into named runs (its flyout groups); absent, the groups' own lists.
  groupsOf?: (tiles: readonly T[]) => TileRun<T>[];
  search: (query: string, tiles: readonly T[]) => T[];
  // The tiles this palette shows (an upload tile hidden without uploads).
  visible?: (tiles: T[], actions: A) => T[];
  name: (tile: T) => string;
  active: (tile: T, pendingDraw: P | null | undefined) => boolean;
  press: (tile: T, actions: A, pendingDraw: P | null | undefined) => () => void;
  dragStart: (tile: T) => ((e: DragEvent) => void) | undefined;
  dragEnd: () => void;
  // The hook giving the card's picture for a tile (the tab's look and the viewer's half read inside), null for a tile
  // that places nothing a preview can draw.
  usePreview: () => (tile: T) => DiagramPreview | null;
  telemetry?: { openedType: string; searchedType: string };
};

/** The gallery, made once per editor at module scope. */
export function createDiagramsGalleryTab<T extends DiagramGalleryTile, A, P>(
  binding: DiagramsGalleryBinding<T, A, P>,
) {
  const { PreviewGalleryTab } = createPreviewGalleryTab({
    PaletteCategoryBrowser: binding.PaletteCategoryBrowser,
  });
  const ids = binding.groups.map((g) => g.id);
  // The group last opened, kept in this browser (palette-sides, as the Shapes side is): the first the first time.
  const store = createPaletteSides<string>(binding.storageKey, ids);

  /** The category's tiles as the gallery's groups. */
  function diagramsGalleryGroups(tiles: readonly T[]): PreviewGalleryGroup<T>[] {
    const runs = binding.groupsOf
      ? binding.groupsOf(tiles)
      : runsByGroupTiles(binding.groups, tiles, binding.root);
    return galleryGroups(binding.groups, runs, tiles, binding.root);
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
    previewOf,
  }: {
    def: T;
    index: number;
    actions: A;
    pendingDraw: P | null | undefined;
    onHover: (def: T | null) => void;
    // Drawn unseen to size the gallery's pane: laid out plainly, no card taking a row.
    sizing: boolean;
    previewOf: (tile: T) => DiagramPreview | null;
  }) {
    const coarse = useCoarsePointer();
    const disabledReason = def.disabled?.reason;
    const active = binding.active(def, pendingDraw);
    const drag = disabledReason ? undefined : binding.dragStart(def);
    const name = binding.name(def);
    const preview = previewOf(def);
    const picture: ReactNode = preview ? (
      <img
        src={preview.src}
        alt=""
        draggable={false}
        decoding="async"
        className="absolute inset-0 h-full w-full object-contain p-1 transition-transform duration-micro group-hover:scale-[1.03] motion-reduce:transition-none"
      />
    ) : (
      <span className="text-slate-500 [&>svg]:h-8 [&>svg]:w-8 dark:text-slate-300">{def.icon}</span>
    );
    return (
      <PreviewCard
        index={index}
        wide={!!preview?.wide && !sizing}
        preview={picture}
        paper={preview?.paper ?? 'transparent'}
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
        onClick={disabledReason ? undefined : binding.press(def, actions, pendingDraw)}
        draggable={drag !== undefined || undefined}
        onDragStart={drag}
        onDragEnd={binding.dragEnd}
        onPointerEnter={() => onHover(def)}
        onFocus={() => onHover(def)}
      />
    );
  }

  function PaletteDiagramsTab({
    tiles,
    actions,
    pendingDraw,
  }: {
    tiles: T[];
    actions: A;
    pendingDraw: P | null | undefined;
  }) {
    const group = store.useSide();
    const coarse = useCoarsePointer();
    const previewOf = binding.usePreview();
    const shown = binding.visible ? binding.visible(tiles, actions) : tiles;
    const groups = diagramsGalleryGroups(shown);
    return (
      <PreviewGalleryTab<T>
        root={binding.root}
        things={binding.things}
        groups={groups}
        group={group}
        onGroup={(id) => {
          if (store.isSide(id)) store.setSide(id);
        }}
        search={binding.search}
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
                previewOf={previewOf}
              />
            ))}
          </PreviewCardGrid>
        )}
        // Its line and what a press does, as the armed banner says it (the card already shows the line; the footer
        // adds how to place it).
        footerItem={(def) => ({
          name: binding.name(def),
          text: <PointerWords text={`${def.blurb ?? def.description}. ${hintFor(coarse)}`} />,
          shortcut: def.shortcut,
        })}
        searchInput={{
          placeholder: 'Search…',
          ariaLabel: `Search ${binding.things}`,
          clearAriaLabel: `Clear the ${binding.thing} search`,
          clearDescription: `Clear the search over every ${binding.thing}.`,
        }}
        telemetry={
          binding.telemetry ?? { openedType: 'DiagramGroup', searchedType: 'DiagramSearch' }
        }
      />
    );
  }

  return { PaletteDiagramsTab, diagramsGalleryGroups, groupStore: store };
}

/** The groups of the Concepts gallery, in the rail's order (livedocuments', livedesign's and liveknowledge's
 *  docs/specs/010-palette/palette-top-level-categories.md "Concepts is a gallery of previews", Work Tracker 1955): the
 *  concept graphics and the Sankey, with no Structures (those editors have no structures that grow as you type). A
 *  tile none names (a new concept graphic) joins a last group under the category's name. */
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
] as const satisfies readonly DiagramGalleryGroupDef[];

// The Concepts group last opened, kept in this browser: Layers the first time, then the group last used.
export const CONCEPTS_GROUP_KEY = 'palette:concepts-group';

/** An editor's pictures module (its lib/diagram-previews): whether a tile's action can be drawn, and its drawing. */
export type ConceptPreviewModule<Act, L, Ap> = {
  hasDiagramPreview: (action: Act) => boolean;
  diagramPreview: (tileId: string, action: Act, look: L, appearance: Ap) => DiagramPreview;
};

/** The Concepts gallery, made once per editor at module scope: the shared groups and names, bound to the editor's
 *  browse, tiles and pictures. The pictures' module is loaded on demand (`previews`, a lazy engine the editor's idle
 *  prefetch also starts), so its builder and the export's renderer stay out of the first load; until it is in, a
 *  card shows its glyph. */
export function createConceptsGalleryTab<
  T extends DiagramGalleryTile & { action: unknown },
  A,
  P,
  L,
  Ap,
>(
  binding: Pick<
    DiagramsGalleryBinding<T, A, P>,
    | 'PaletteCategoryBrowser'
    | 'search'
    | 'visible'
    | 'name'
    | 'active'
    | 'press'
    | 'dragStart'
    | 'dragEnd'
  > & {
    previews: LazyEngine<ConceptPreviewModule<T['action'], L, Ap>>;
    usePreviewLook: () => L;
    useAppearance: () => { appearance: Ap };
  },
) {
  const { previews, usePreviewLook, useAppearance, ...rest } = binding;
  /** The card's picture for a tile, in the active tab's look and the viewer's half. */
  function usePreview() {
    const look = usePreviewLook();
    const { appearance } = useAppearance();
    const [module, setModule] = useState(previews.current);
    useEffect(() => {
      if (!module) void previews.load().then(setModule);
    }, [module]);
    return (def: T) =>
      module?.hasDiagramPreview(def.action)
        ? module.diagramPreview(def.id, def.action, look, appearance)
        : null;
  }
  return createDiagramsGalleryTab<T, A, P>({
    ...rest,
    root: 'Concepts',
    things: 'concept graphics',
    thing: 'concept graphic',
    storageKey: CONCEPTS_GROUP_KEY,
    groups: CONCEPTS_GROUPS,
    usePreview,
  });
}
