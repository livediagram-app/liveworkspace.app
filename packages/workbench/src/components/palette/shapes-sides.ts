'use client';

import type { SegmentedOption } from '@liveworkspace/ui';
import { createPaletteSides } from './palette-sides';

// The Shapes category's sides (docs/specs/008-canvas/canvas-and-palette.md "Shapes category", Work Trackers 1918, 1956
// and 1965): the common diagramming notations its gallery's rail lists, in the rail's order, which is also the order of
// a search's groups. Every editor's Shapes tiles are split by these, by tile id, so a tile's id (and with it every
// layout, Popular pick and preset that names it) never changes when it moves side.
//
// A notation shows every shape it uses, so a tile may be on several sides (a cylinder is the Flowchart's database and
// Network's): it is the same tile on each, listed by id. Adding a notation is one entry here, before Other: its name,
// its line, its rail glyph's tile, the tiles it shows in order, and the id prefix of its own tiles. A side with a
// prefix is offered only where a palette has one of its own tiles, so a palette that has only the basics it borrows
// never shows it. Other is last and holds whatever no side claims, so a new tile is never lost.

export type ShapesSide =
  | 'basic'
  | 'flowchart'
  | 'bpmn'
  | 'uml'
  | 'erd'
  | 'network'
  | 'architecture'
  | 'wireframe'
  | 'other';

type ShapesSideDef = SegmentedOption<ShapesSide> & {
  // The tiles it shows, by id, in this order: its own and the ones it shares with another side.
  tiles?: readonly string[];
  // Its own tiles: every id starting with this. A side with a prefix is offered only beside one of them.
  prefix?: string;
  // The tile whose glyph stands for the side on the rail (its first tile where a palette lacks it).
  glyph: string;
};

// The connectors' ids, the ones a notation draws its relationships with.
const UML_CONNECTORS = [
  'uml:association',
  'uml:inheritance',
  'uml:realization',
  'uml:dependency',
  'uml:aggregation',
  'uml:composition',
];

export const SHAPES_SIDE_DEFS: readonly ShapesSideDef[] = [
  {
    value: 'basic',
    label: 'Basic',
    glyph: 'shapes:square',
    description: 'The everyday shapes: square, circle, diamond, triangle and hexagon.',
    tiles: [
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'shapes:triangle',
      'shapes:hexagon',
      // Where a palette keeps its hand-drawn outlines and connectors in Shapes (livedocuments' slides and pages),
      // they sit with the basics, so the arrow is still one press from the shapes it joins.
      'tools:polygon',
      'tools:arrow',
      'tools:line',
    ],
  },
  {
    value: 'flowchart',
    label: 'Flowchart',
    glyph: 'shapes:document',
    description:
      'Start and end, process, decision, input and output, document, database, manual step, preparation and connector.',
    tiles: [
      'shapes:stadium',
      'shapes:square',
      'shapes:diamond',
      'shapes:parallelogram',
      'shapes:document',
      'shapes:cylinder',
      'shapes:trapezoid',
      'shapes:hexagon',
      'shapes:circle',
    ],
  },
  {
    value: 'bpmn',
    label: 'BPMN',
    glyph: 'bpmn:exclusive-gateway',
    description: 'Business process notation: events, tasks, gateways, data and pools.',
    prefix: 'bpmn:',
  },
  {
    value: 'uml',
    label: 'UML',
    glyph: 'uml:class',
    description:
      'Class, use case, activity and state diagrams: classes, actors, use cases, states, nodes and their connectors.',
    prefix: 'uml:',
    tiles: [
      'uml:class',
      'uml:actor',
      'uml:use-case',
      'tools:boundary',
      'uml:state',
      'uml:initial',
      'uml:final',
      'uml:decision',
      'uml:fork',
      'tools:sequence',
      ...UML_CONNECTORS,
    ],
  },
  {
    value: 'erd',
    label: 'Entity Relationship',
    glyph: 'tools:entity',
    description: 'Entities, attributes, relationships and their cardinality.',
    prefix: 'erd:',
    tiles: [
      'tools:entity',
      'erd:attribute',
      'erd:relationship',
      'erd:one-to-one',
      'erd:one-to-many',
      'erd:many-to-many',
      'erd:zero-or-many',
    ],
  },
  {
    value: 'network',
    label: 'Network',
    glyph: 'network:router',
    description: 'Routers, switches, firewalls, servers, devices, the internet and the cloud.',
    prefix: 'network:',
    tiles: [
      'network:router',
      'network:switch',
      'network:firewall',
      'network:server',
      'network:desktop',
      'network:laptop',
      'network:phone',
      'network:wireless',
      'network:internet',
      'shapes:cloud',
      'shapes:cylinder',
      'network:storage',
    ],
  },
  {
    value: 'architecture',
    label: 'Architecture',
    glyph: 'network:server',
    description:
      'Software and cloud architecture: the C4 elements, servers, queues, load balancers and boundaries.',
    prefix: 'arch:',
    tiles: [
      'diagrams:c4-person',
      'diagrams:c4-system',
      'diagrams:c4-container',
      'diagrams:c4-component',
      'diagrams:c4-external',
      'diagrams:c4-database',
      'network:server',
      'arch:load-balancer',
      'arch:queue',
      'arch:web-app',
      'network:phone',
      'network:internet',
      'shapes:cloud',
      'tools:boundary',
    ],
  },
  {
    value: 'wireframe',
    label: 'Wireframe',
    glyph: 'devices:browser',
    description:
      'Device frames for screens and mock-ups: browser, monitor, laptop, phone, tablet and watch.',
    prefix: 'devices:',
  },
  {
    value: 'other',
    label: 'Other',
    glyph: 'shapes:star',
    description: 'Stars, clouds and speech bubbles.',
    tiles: ['shapes:star', 'shapes:cloud', 'shapes:speech-bubble'],
  },
];

/** The sides, in the rail's order. */
export const SHAPES_SIDES: readonly ShapesSide[] = SHAPES_SIDE_DEFS.map((s) => s.value);

const holds = (side: ShapesSideDef, id: string) =>
  !!side.tiles?.includes(id) || (!!side.prefix && id.startsWith(side.prefix));

const claimed = (id: string) => SHAPES_SIDE_DEFS.some((s) => holds(s, id));

/** Whether a side holds a tile: it lists it or owns its prefix; Other also takes every tile no side claims. */
export function shapesSideHolds(side: ShapesSide, tileId: string): boolean {
  const def = SHAPES_SIDE_DEFS.find((s) => s.value === side);
  if (!def) return false;
  return holds(def, tileId) || (side === 'other' && !claimed(tileId));
}

/** The first side, in the rail's order, a tile is on; Other for a tile no side claims. */
export function shapesSideOf(tileId: string): ShapesSide {
  return SHAPES_SIDE_DEFS.find((s) => holds(s, tileId))?.value ?? 'other';
}

/** A palette's Shapes tiles by side, in the rail's order, each side's in its own order (its listed ids first, as
 *  listed, then the rest as given). A tile a notation shares shows on each of its sides as the same object. A side
 *  with no tile on this palette is left out, and so is a notation with none of its own (its prefix's) here. */
export function shapesBySide<T extends { id: string }>(
  tiles: readonly T[],
): { side: ShapesSide; tiles: T[] }[] {
  const bare = tiles.map(undivided);
  return SHAPES_SIDE_DEFS.flatMap((def) => {
    const own = bare.filter((t) => shapesSideHolds(def.value, t.id));
    if (own.length === 0) return [];
    if (def.prefix && !own.some((t) => t.id.startsWith(def.prefix!))) return [];
    const at = (t: T) => {
      const i = def.tiles?.indexOf(t.id) ?? -1;
      return i < 0 ? Number.MAX_SAFE_INTEGER : i;
    };
    // A stable sort, so the unlisted keep their given order. A layout's group dividers (`dividerAfter`) split the
    // old flat list into these same sets, so a side drops them.
    return [{ side: def.value, tiles: [...own].sort((a, b) => at(a) - at(b)) }];
  });
}

function undivided<T extends { id: string }>(tile: T): T {
  if (!('dividerAfter' in tile)) return tile;
  const { dividerAfter: _ends, ...rest } = tile as T & { dividerAfter?: boolean };
  return rest as T;
}

// The side last browsed, kept in this browser (palette-sides): opens on Basic the first time, then on the side last
// used, in every mode and every palette.
export const SHAPES_SIDE_KEY = 'palette:shapes-side';

const SHAPES_SIDE_STORE = createPaletteSides<ShapesSide>(SHAPES_SIDE_KEY, SHAPES_SIDES);

/** Which side the Shapes category browses: the one last picked, Basic until then. */
export const useShapesSide: () => ShapesSide = SHAPES_SIDE_STORE.useSide;

/** The same, read once outside render. */
export const readShapesSide: () => ShapesSide = SHAPES_SIDE_STORE.readSide;

/** Turns the Shapes category to a side, for every palette showing it. */
export const setShapesSide: (side: ShapesSide) => void = SHAPES_SIDE_STORE.setSide;

/** The side a palette shows: the remembered one when it has tiles there, else its first side with any. */
export function shownShapesSide<T extends { id: string }>(
  bySide: readonly { side: ShapesSide; tiles: T[] }[],
  wanted: ShapesSide,
): { side: ShapesSide; tiles: T[] } | null {
  return bySide.find((s) => s.side === wanted) ?? bySide[0] ?? null;
}

/** The tiles a palette's Shapes shows on the side remembered (the Toolbar strip's), every tile when it has one side. */
export function shapesOnSide<T extends { id: string }>(
  tiles: readonly T[],
  wanted: ShapesSide,
): T[] {
  return shownShapesSide(shapesBySide(tiles), wanted)?.tiles ?? [];
}
