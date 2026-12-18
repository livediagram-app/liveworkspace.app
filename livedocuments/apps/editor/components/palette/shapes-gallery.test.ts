// The Shapes gallery's sides over this editor's own tiles (docs/specs/008-canvas/canvas-and-palette.md "Shapes
// category", Work Tracker 1918): every side offered has shapes, and every Shapes tile is on exactly one side, its id
// unchanged, so layouts, Popular and presets still find it.

import { describe, expect, it } from 'vitest';
import {
  shapesBySide,
  type ShapesSide,
} from '@liveworkspace/workbench/components/palette/shapes-sides';
import { PALETTE_LAYOUTS, paletteCategoriesFor } from './palette-layouts';
import type { PaletteKind } from '@/lib/palette-kind';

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
  it.each(Object.keys(PALETTE_LAYOUTS) as PaletteKind[])(
    'offers Basic, Flowchart and Other on a %s page',
    (kind) => {
      const shapes = paletteCategoriesFor({ pagesKind: kind }).find((c) => c.id === 'shapes');
      if (!shapes?.tiles) return;
      expect(sidesOf(shapes.tiles)).toEqual<ShapesSide[]>(['basic', 'flowchart', 'other']);
    },
  );

  it('keeps the slide palette’s Polygon, Arrow and Line with the basics', () => {
    const shapes = paletteCategoriesFor({ pagesKind: 'slide' }).find((c) => c.id === 'shapes')!;
    const basic = shapesBySide(shapes.tiles!)
      .find((s) => s.side === 'basic')!
      .tiles.map((t) => t.id);
    expect(basic).toEqual(expect.arrayContaining(['tools:polygon', 'tools:arrow', 'tools:line']));
  });
});
