// The Shapes gallery's sides over this editor's own tiles (docs/specs/008-canvas/canvas-and-palette.md "Shapes
// category", Work Trackers 1918 and 1965): every side offered has shapes, every Shapes tile is on at least one side, its
// id unchanged, so layouts, Popular and presets still find it, and a tile two sides share is one definition on both.

import { describe, expect, it } from 'vitest';
import {
  shapesBySide,
  type ShapesSide,
} from '@liveworkspace/workbench/components/palette/shapes-sides';
import { paletteCategoriesFor } from './palette-layouts';
import { tileById, tileDisplayName } from './palette-tile-defs';

const shapes = (mode: 'diagram' | 'workshop') =>
  paletteCategoriesFor(mode).find((c) => c.id === 'shapes')!.tiles!;

const sidesOf = (tiles: readonly { id: string }[]) => {
  const bySide = shapesBySide(tiles);
  // Nothing lost, ids kept, no side holding a tile twice.
  const shown = bySide.flatMap((s) => s.tiles);
  expect([...new Set(shown.map((t) => t.id))].toSorted()).toEqual(
    tiles.map((t) => t.id).toSorted(),
  );
  for (const side of bySide) {
    expect(side.tiles.length, side.side).toBeGreaterThan(0);
    expect(new Set(side.tiles.map((t) => t.id)).size, side.side).toBe(side.tiles.length);
  }
  // A tile on several sides is one definition: the same object on each.
  for (const t of shown) expect(shown.find((u) => u.id === t.id)).toBe(t);
  return bySide.map((s) => s.side);
};

describe('the Shapes gallery’s sides', () => {
  it('offers every notation in Diagram, and Basic, Flowchart and Other in Workshop', () => {
    expect(sidesOf(shapes('diagram'))).toEqual<ShapesSide[]>([
      'basic',
      'flowchart',
      'bpmn',
      'uml',
      'erd',
      'architecture',
      'wireframe',
      'other',
    ]);
    expect(sidesOf(shapes('workshop'))).toEqual<ShapesSide[]>(['basic', 'flowchart', 'other']);
  });

  it('holds what the spec lists in each group, every group with shapes', () => {
    const groups = Object.fromEntries(
      shapesBySide(shapes('diagram')).map((g) => [g.side, g.tiles.map((t) => t.id)]),
    );
    // docs/specs/010-palette/palette-top-level-categories.md "The Shapes gallery's groups": its counts.
    expect(Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length]))).toEqual({
      basic: 7,
      flowchart: 9,
      bpmn: 14,
      uml: 16,
      erd: 7,
      architecture: 14,
      wireframe: 7,
      other: 3,
    });
    // Work Tracker 1977: Basic is the five shapes, then the Arrow and the Line that join them.
    expect(groups.basic).toEqual([
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'shapes:triangle',
      'shapes:hexagon',
      'tools:arrow',
      'tools:line',
    ]);
    expect(
      Object.fromEntries(
        shapesBySide(shapes('workshop')).map((g) => [g.side, g.tiles.map((t) => t.id)]),
      ).basic!.slice(-2),
    ).toEqual(['tools:arrow', 'tools:line']);
    // A shape a notation uses is in its group too, from the one tile.
    expect(groups.flowchart).toEqual(expect.arrayContaining(['shapes:square', 'shapes:diamond']));
    expect(groups.architecture).toEqual(
      expect.arrayContaining([
        'diagrams:c4-person',
        'arch:server',
        'shapes:cloud',
        'tools:boundary',
      ]),
    );
    // No Network group (Work Tracker 1970): network devices are the Icons gallery's, so no Shapes tile places one.
    expect(groups.network).toBeUndefined();
    const all = Object.values(groups).flat();
    expect(all.some((id) => id.startsWith('network:'))).toBe(false);
    for (const caption of ['Router', 'Switch', 'Firewall', 'Wireless', 'Storage', 'Desktop'])
      expect(all.map((id) => tileDisplayName(tileById(id)!))).not.toContain(caption);
    expect(groups.uml).toEqual(expect.arrayContaining(['tools:sequence', 'tools:boundary']));
    expect(groups.erd![0]).toBe('tools:entity');
    // Every tile in a group is a real catalogue tile, its glyph and name set.
    for (const id of Object.values(groups).flat()) {
      const def = tileById(id);
      expect(def, id).toBeDefined();
      expect(def!.icon, id).toBeTruthy();
      expect(tileDisplayName(def!).length, id).toBeGreaterThan(1);
    }
  });
});
