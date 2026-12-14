import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PALETTE_TILES, TILE_GLYPH_PX, tileById, tilesForCategory } from './palette-tile-defs';

// The tile catalogue feeds a dashboard slot's picker, which addresses tiles by id. These invariants pin the contracts they rely on.

describe('PALETTE_TILES catalogue', () => {
  it('has unique ids (the slot picker addresses tiles by id)', () => {
    const ids = PALETTE_TILES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // Plan places boards, sheets, views and dashboard cards, and beside them the sticky note a slot's Utilities offer:
  // nothing a diagram is drawn with (docs/specs/002-project-scope/product-scope.md "Out").
  it('holds only what Plan places', () => {
    const others = PALETTE_TILES.filter((t) => t.section === 'tools').map((t) => t.id);
    expect(others).toEqual(['tools:sticky']);
  });

  // A dashboard slot offers each of these as a group (SlotFillPicker), so an empty one would be a heading over
  // nothing.
  it.each(['plan-boards', 'plan-sheets', 'plan-metrics', 'plan-visualisations'] as const)(
    'gives %s tiles of its own',
    (section) => {
      expect(tilesForCategory(section).length).toBeGreaterThan(0);
    },
  );

  it('finds a tile by its id', () => {
    expect(tileById('tools:sticky')?.action).toEqual({ type: 'sticky' });
    expect(tileById('shapes:square')).toBeUndefined();
  });
});

// One tile strip, one size step (docs/specs/004-interface-design/iconography.md): every tile glyph
// that renders through Glyph does so at TILE_GLYPH_PX, so a strip of tiles reads as one set.
describe('palette tile glyph size', () => {
  const glyphTiles = PALETTE_TILES.map(
    (t) => [t.id, renderToStaticMarkup(<>{t.icon}</>)] as const,
  ).filter(([, svg]) => svg.includes('lvd-glyph'));

  it.each(glyphTiles)('%s renders at the tile step', (_id, svg) => {
    expect(Number(/width="([\d.]+)"/.exec(svg)![1])).toBe(TILE_GLYPH_PX);
  });
});
