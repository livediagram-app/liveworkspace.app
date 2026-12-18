// The Shapes gallery's sides over this editor's own tiles (docs/specs/008-canvas/canvas-and-palette.md "Shapes
// category", Work Tracker 1918): every side offered has shapes, and every Shapes tile is on exactly one side, its id
// unchanged, so layouts, Popular and presets still find it.

import { describe, expect, it } from 'vitest';
import {
  shapesBySide,
  type ShapesSide,
} from '@liveworkspace/workbench/components/palette/shapes-sides';
import { paletteCategoriesFor } from './palette-layouts';

const sidesOf = (tiles: readonly { id: string }[]) => {
  const bySide = shapesBySide(tiles);
  // Exactly one side each, nothing lost or doubled, ids kept.
  expect(bySide.flatMap((s) => s.tiles.map((t) => t.id)).toSorted()).toEqual(
    tiles.map((t) => t.id).toSorted(),
  );
  for (const side of bySide) expect(side.tiles.length, side.side).toBeGreaterThan(0);
  return bySide.map((s) => s.side);
};

describe('the Shapes gallery’s sides', () => {
  it('offers Basic, Flowchart, BPMN and Other in Diagram, and every side but BPMN in Workshop', () => {
    const shapes = (mode: 'diagram' | 'workshop') =>
      paletteCategoriesFor(mode).find((c) => c.id === 'shapes')!.tiles!;
    expect(sidesOf(shapes('diagram'))).toEqual<ShapesSide[]>([
      'basic',
      'flowchart',
      'bpmn',
      'other',
    ]);
    expect(sidesOf(shapes('workshop'))).toEqual<ShapesSide[]>(['basic', 'flowchart', 'other']);
  });
});
