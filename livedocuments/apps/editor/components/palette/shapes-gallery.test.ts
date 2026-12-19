// The Shapes gallery's sides over this editor's own tiles (docs/specs/008-canvas/canvas-and-palette.md "Shapes
// category", Work Trackers 1918 and 1965): every side offered has shapes, every Shapes tile is on at least one side, its
// id unchanged, so layouts, Popular and presets still find it, and a tile two sides share is one definition on both.

import { describe, expect, it } from 'vitest';
import {
  shapesBySide,
  type ShapesSide,
} from '@liveworkspace/workbench/components/palette/shapes-sides';
import { PALETTE_LAYOUTS, paletteCategoriesFor } from './palette-layouts';
import type { PaletteKind } from '@/lib/palette-kind';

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

  // Work Tracker 1977: the Arrow and the Line end Basic on every page kind that offers them, and no other category
  // (no Draw) holds them.
  it.each(['design', 'slide', 'article'] as const)(
    'ends Basic with the Arrow and the Line on a %s page, in Shapes alone',
    (kind) => {
      const cats = paletteCategoriesFor({ pagesKind: kind });
      const shapes = cats.find((c) => c.id === 'shapes')!;
      const basic = shapesBySide(shapes.tiles!)
        .find((s) => s.side === 'basic')!
        .tiles.map((t) => t.id);
      expect(basic.slice(-2)).toEqual(['tools:arrow', 'tools:line']);
      expect(cats.map((c) => c.id)).not.toContain('draw');
      for (const id of ['tools:arrow', 'tools:line'])
        expect(cats.filter((c) => c.tiles?.some((t) => t.id === id)).map((c) => c.id)).toEqual([
          'shapes',
        ]);
    },
  );
});
