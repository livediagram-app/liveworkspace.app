// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  readShapesSide,
  setShapesSide,
  SHAPES_SIDE_DEFS,
  SHAPES_SIDE_KEY,
  SHAPES_SIDES,
  shapesBySide,
  shapesOnSide,
  shapesSideHolds,
  shapesSideOf,
  shownShapesSide,
} from './shapes-sides';

// docs/specs/008-canvas/canvas-and-palette.md "Shapes category" (Work Trackers 1918, 1965 and 1970): the Shapes gallery's
// sides, which tiles each shows, and the side remembered on this device.

afterEach(() => {
  setShapesSide('basic');
  localStorage.clear();
});

// Every Shapes tile any editor has, the BPMN ones livediagram's.
const SHAPES = [
  'shapes:square',
  'shapes:circle',
  'shapes:diamond',
  'shapes:cylinder',
  'shapes:parallelogram',
  'shapes:hexagon',
  'shapes:document',
  'shapes:stadium',
  'shapes:cloud',
  'shapes:triangle',
  'shapes:trapezoid',
  'shapes:star',
  'shapes:speech-bubble',
];
const BPMN = ['bpmn:start-event', 'bpmn:task', 'bpmn:exclusive-gateway', 'bpmn:pool'];
const tile = (id: string, dividerAfter = false) => ({
  id,
  ...(dividerAfter ? { dividerAfter } : {}),
});

describe('the sides', () => {
  it('are the common notations, Basic first and Other last (Work Tracker 1965)', () => {
    expect(SHAPES_SIDES).toEqual([
      'basic',
      'flowchart',
      'bpmn',
      'uml',
      'erd',
      'architecture',
      'wireframe',
      'other',
    ]);
    expect(SHAPES_SIDE_DEFS.map((s) => s.label)).toEqual([
      'Basic',
      'Flowchart',
      'BPMN',
      'UML',
      'Entities',
      'Architecture',
      'Wireframe',
      'Other',
    ]);
    // Each says what it holds in the switch's hover card, and names a glyph it holds.
    for (const side of SHAPES_SIDE_DEFS) {
      expect(side.description.length).toBeGreaterThan(10);
      expect(shapesSideHolds(side.value, side.glyph), side.value).toBe(true);
    }
  });

  it('put each shape on its first side, the rest of its sides sharing it', () => {
    const on = (side: string) => [...SHAPES, ...BPMN].filter((id) => shapesSideOf(id) === side);
    expect(on('basic')).toEqual([
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'shapes:hexagon',
      'shapes:triangle',
    ]);
    expect(on('flowchart')).toEqual([
      'shapes:cylinder',
      'shapes:parallelogram',
      'shapes:document',
      'shapes:stadium',
      'shapes:trapezoid',
    ]);
    expect(on('bpmn')).toEqual(BPMN);
    // The cloud is Architecture's first, and Other's too.
    expect(on('architecture')).toEqual(['shapes:cloud']);
    expect(on('other')).toEqual(['shapes:star', 'shapes:speech-bubble']);
    for (const side of ['architecture', 'other'] as const)
      expect(shapesSideHolds(side, 'shapes:cloud'), side).toBe(true);
    expect(shapesSideHolds('flowchart', 'shapes:cylinder')).toBe(true);
    // No side lists a tile twice.
    for (const side of SHAPES_SIDE_DEFS) {
      const listed = side.tiles ?? [];
      expect(new Set(listed).size, side.value).toBe(listed.length);
    }
    expect(shapesSideHolds('basic', 'shapes:star')).toBe(false);
  });

  it('keep a hand-drawn outline or connector with the basics, and lose no tile they do not name', () => {
    expect(shapesSideOf('tools:arrow')).toBe('basic');
    expect(shapesSideOf('tools:line')).toBe('basic');
    expect(shapesSideOf('tools:polygon')).toBe('basic');
    // A tile no set claims (a new shape) lands on Other rather than vanishing.
    expect(shapesSideOf('shapes:heart')).toBe('other');
    expect(shapesSideHolds('other', 'shapes:heart')).toBe(true);
    expect(shapesSideHolds('basic', 'shapes:heart')).toBe(false);
    // A notation's own tiles by prefix, even one it does not list.
    expect(shapesSideOf('uml:anything')).toBe('uml');
  });

  // Work Tracker 1977: in every palette the Arrow and the Line come after the basic shapes, and Basic says so.
  it('sort the Arrow and the Line after the shapes on Basic, whatever order a palette gives', () => {
    const basic = shapesBySide(
      ['tools:line', 'tools:arrow', ...SHAPES, 'tools:polygon'].map((id) => tile(id)),
    ).find((s) => s.side === 'basic')!;
    expect(basic.tiles.map((t) => t.id)).toEqual([
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'shapes:triangle',
      'shapes:hexagon',
      'tools:polygon',
      'tools:arrow',
      'tools:line',
    ]);
    expect(SHAPES_SIDE_DEFS[0]!.description).toMatch(/arrow and line/);
  });
});

describe('a palette’s tiles by side', () => {
  it('groups them in the rail’s order, each side in its own order, leaving out a side with none', () => {
    const groups = shapesBySide([...SHAPES, ...BPMN].map((id) => tile(id)));
    expect(groups.map((g) => g.side)).toEqual(['basic', 'flowchart', 'bpmn', 'other']);
    expect(groups[1]!.tiles.map((t) => t.id)).toEqual([
      'shapes:stadium',
      'shapes:square',
      'shapes:diamond',
      'shapes:parallelogram',
      'shapes:document',
      'shapes:cylinder',
      'shapes:trapezoid',
      'shapes:hexagon',
      'shapes:circle',
    ]);
    // BPMN's are by prefix, so they keep the order they were given.
    expect(groups[2]!.tiles.map((t) => t.id)).toEqual(BPMN);
    // Without the BPMN tiles (every editor but livediagram's Diagram mode) there is no BPMN side.
    expect(shapesBySide(SHAPES.map((id) => tile(id))).map((g) => g.side)).toEqual([
      'basic',
      'flowchart',
      'other',
    ]);
    expect(shapesBySide([])).toEqual([]);
  });

  it('shares one tile between its sides, the same object in each', () => {
    const tiles = [...SHAPES, 'arch:queue', 'arch:server'].map((id) => tile(id));
    const groups = shapesBySide(tiles);
    expect(groups.map((g) => g.side)).toEqual(['basic', 'flowchart', 'architecture', 'other']);
    const of = (side: string, id: string) =>
      groups.find((g) => g.side === side)!.tiles.find((t) => t.id === id);
    const cloud = tiles.find((t) => t.id === 'shapes:cloud');
    expect(of('architecture', 'shapes:cloud')).toBe(cloud);
    expect(of('other', 'shapes:cloud')).toBe(cloud);
    // A divider dropped once, so even a tile that carried one is one object on each side.
    const divided = shapesBySide([tile('shapes:diamond', true)]);
    expect(divided[0]!.tiles[0]).toBe(divided[1]!.tiles[0]);
  });

  it('drops the old flat list’s group dividers, which these sides replace', () => {
    const groups = shapesBySide([
      tile('shapes:square'),
      tile('shapes:diamond', true),
      tile('shapes:cylinder'),
    ]);
    for (const g of groups) for (const t of g.tiles) expect('dividerAfter' in t).toBe(false);
  });

  it('shows the side wanted when it has tiles, else the first that does', () => {
    const groups = shapesBySide(SHAPES.map((id) => tile(id)));
    expect(shownShapesSide(groups, 'other')?.side).toBe('other');
    expect(shownShapesSide(groups, 'bpmn')?.side).toBe('basic');
    expect(shownShapesSide([], 'basic')).toBeNull();
    expect(
      shapesOnSide(
        SHAPES.map((id) => tile(id)),
        'other',
      ).map((t) => t.id),
    ).toEqual(['shapes:star', 'shapes:cloud', 'shapes:speech-bubble']);
  });
});

describe('the side remembered on this device', () => {
  it('is Basic the first time, then the side last used, under its own key', () => {
    expect(readShapesSide()).toBe('basic');
    setShapesSide('bpmn');
    expect(readShapesSide()).toBe('bpmn');
    expect(localStorage.getItem(SHAPES_SIDE_KEY)).toBe('bpmn');
  });

  it('opens on Basic when what is stored names no side', async () => {
    localStorage.setItem(SHAPES_SIDE_KEY, 'triangles');
    // A fresh page: nothing turned yet this visit, so the side comes from storage alone.
    vi.resetModules();
    const fresh = await import('./shapes-sides');
    expect(fresh.readShapesSide()).toBe('basic');
  });

  it('opens on Basic for the Network group it no longer has, and on Entities for Entity Relationship (Work Tracker 1970)', async () => {
    localStorage.setItem(SHAPES_SIDE_KEY, 'network');
    vi.resetModules();
    let fresh = await import('./shapes-sides');
    expect(fresh.SHAPES_SIDES).not.toContain('network');
    expect(fresh.readShapesSide()).toBe('basic');
    // A network tile left in some palette's list is no longer a group's: it falls to Other.
    expect(fresh.shapesSideOf('network:router')).toBe('other');
    localStorage.setItem(SHAPES_SIDE_KEY, 'erd');
    vi.resetModules();
    fresh = await import('./shapes-sides');
    expect(fresh.readShapesSide()).toBe('erd');
    expect(fresh.SHAPES_SIDE_DEFS.find((s) => s.value === 'erd')?.label).toBe('Entities');
  });
});
