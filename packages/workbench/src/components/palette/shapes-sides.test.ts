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
  shapesSideOf,
  shownShapesSide,
} from './shapes-sides';

// docs/specs/008-canvas/canvas-and-palette.md "Shapes category" (Work Tracker 1918): the Shapes gallery's sides, which
// tile is on which, and the side remembered on this device.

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
  it('are Basic, Flowchart, BPMN and Other, in that order', () => {
    expect(SHAPES_SIDES).toEqual(['basic', 'flowchart', 'bpmn', 'other']);
    expect(SHAPES_SIDE_DEFS.map((s) => s.label)).toEqual(['Basic', 'Flowchart', 'BPMN', 'Other']);
    // Each says what it holds in the switch's hover card.
    for (const side of SHAPES_SIDE_DEFS) expect(side.description.length).toBeGreaterThan(10);
  });

  it('put every shape on exactly one side, the split the PR lists', () => {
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
    expect(on('other')).toEqual(['shapes:cloud', 'shapes:star', 'shapes:speech-bubble']);
    // Each listed id is claimed once: no set names a tile another set names.
    const listed = SHAPES_SIDE_DEFS.flatMap((s) => s.tiles ?? []);
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('keep a hand-drawn outline or connector with the basics, and lose no tile they do not name', () => {
    expect(shapesSideOf('tools:arrow')).toBe('basic');
    expect(shapesSideOf('tools:line')).toBe('basic');
    expect(shapesSideOf('tools:polygon')).toBe('basic');
    // A tile no set claims (a new shape) lands on Other rather than vanishing.
    expect(shapesSideOf('shapes:heart')).toBe('other');
  });
});

describe('a palette’s tiles by side', () => {
  it('groups them in the switch’s order, each side in its own order, leaving out a side with none', () => {
    const groups = shapesBySide([...SHAPES, ...BPMN].map((id) => tile(id)));
    expect(groups.map((g) => g.side)).toEqual(['basic', 'flowchart', 'bpmn', 'other']);
    expect(groups[1]!.tiles.map((t) => t.id)).toEqual([
      'shapes:stadium',
      'shapes:parallelogram',
      'shapes:document',
      'shapes:cylinder',
      'shapes:trapezoid',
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
});
