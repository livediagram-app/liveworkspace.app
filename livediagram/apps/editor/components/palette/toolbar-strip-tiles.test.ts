// What the Toolbar layout's strip shows per category (docs/specs/007-editor/toolbar-layout.md).

import { describe, expect, it } from 'vitest';
import { PALETTE_CATEGORIES } from './palette-categories';
import { tilesForCategory } from './palette-tile-defs';
import { paletteCategoriesFor } from './palette-layouts';
import {
  STRIP_TILE_LIMIT,
  desktopStripTileLimit,
  fitStripTiles,
  stripCrowdsCorners,
  phoneStripTileLimit,
  stripTilesFor,
} from './toolbar-strip-tiles';
import type { ShapesSide } from '@liveworkspace/workbench/components/palette/shapes-sides';

const NONE = { hasImage: true };
// Diagram mode's Popular, as its palette layout fills it.
const diagramPopular = paletteCategoriesFor('diagram').find((c) => c.id === 'popular')!.tiles!;

describe('stripTilesFor', () => {
  it('never shows more than the limit', () => {
    for (const c of PALETTE_CATEGORIES) {
      expect(stripTilesFor(c.id, NONE).tiles.length, c.id).toBeLessThanOrEqual(STRIP_TILE_LIMIT);
    }
  });

  it('offers More whenever a fixed category has tiles past the limit', () => {
    for (const c of PALETTE_CATEGORIES) {
      if (tilesForCategory(c.id).length > STRIP_TILE_LIMIT) {
        expect(stripTilesFor(c.id, NONE).hasMore, c.id).toBe(true);
      }
    }
  });

  it('always offers More for the categories whose body is more than tiles', () => {
    // The searchable galleries (Icons and Shapes, each with its sides) and My shapes (no strip tiles of its own) can
    // only be fully reached through More.
    for (const id of ['icons', 'shapes', 'my-shapes']) {
      expect(stripTilesFor(id, NONE).hasMore, id).toBe(true);
    }
  });

  it('shows a short category whole, with no More', () => {
    const devices = tilesForCategory('devices');
    expect(devices.length).toBeLessThanOrEqual(STRIP_TILE_LIMIT);
    const strip = stripTilesFor('devices', NONE);
    expect(strip.tiles.map((t) => t.id)).toEqual(devices.map((t) => t.id));
    expect(strip.hasMore).toBe(false);
  });

  it("shows the tiles a mode's layout hands it, in the layout's order", () => {
    const [a, b] = tilesForCategory('shapes');
    const strip = stripTilesFor('popular', { hasImage: true, tiles: [b!, a!] });
    expect(strip.tiles.map((t) => t.id)).toEqual([b!.id, a!.id]);
    expect(strip.hasMore).toBe(false);
  });

  // docs/specs/007-editor/toolbar-layout.md: using a tile never reorders the strip.
  it('keeps the category\u2019s own order, the first tiles on the strip and the rest behind More', () => {
    const own = tilesForCategory('draw').map((t) => t.id);
    const strip = stripTilesFor('draw', { ...NONE, limit: 4 });
    expect(strip.hasMore).toBe(true);
    expect(strip.tiles.map((t) => t.id)).toEqual(own.slice(0, strip.tiles.length));
  });

  // canvas-and-palette.md "Shapes category": the strip shows the side the gallery shows, More the whole gallery.
  it('shows the Shapes side the gallery shows, Basic until another is picked', () => {
    const ids = (side?: ShapesSide) =>
      stripTilesFor('shapes', { ...NONE, ...(side ? { shapesSide: side } : {}) }).tiles.map(
        (t) => t.id,
      );
    expect(ids()).toEqual([
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'shapes:triangle',
      'shapes:hexagon',
    ]);
    expect(ids('flowchart')).toEqual([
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
    // BPMN is Diagram mode's alone: its layout hands Shapes the BPMN tiles; without them the strip shows Basic.
    const diagramShapes = paletteCategoriesFor('diagram').find((c) => c.id === 'shapes')!.tiles!;
    const bpmn = stripTilesFor('shapes', { ...NONE, tiles: diagramShapes, shapesSide: 'bpmn' });
    expect(bpmn.tiles.length).toBeGreaterThan(0);
    expect(bpmn.tiles.every((t) => t.id.startsWith('bpmn:'))).toBe(true);
    expect(ids('bpmn')[0]).toBe('shapes:square');
    expect(ids('other')).toEqual(['shapes:star', 'shapes:cloud', 'shapes:speech-bubble']);
    // A side's tiles carry none of the old flat list's dividers.
    expect(stripTilesFor('shapes', { ...NONE, shapesSide: 'flowchart' }).dividersAfter.size).toBe(
      0,
    );
    expect(stripTilesFor('shapes', NONE).hasMore).toBe(true);
  });

  // "Fixed dividers": each category's groups, between the tiles shown.
  it.each([
    ['write', ['tools:text']],
    ['draw', ['tools:highlighter', 'tools:polygon']],
    ['devices', ['devices:laptop']],
    ['media', ['media:embed-live']],
    ['data', ['data:legend']],
  ])('divides %s into its groups', (category, after) => {
    expect([...stripTilesFor(category, NONE).dividersAfter]).toEqual(after);
  });

  it('drops the dividers of a category that exactly fills the strip, keeping every tile', () => {
    // Components holds the strip's full twelve tiles (with the Card, Badge and Step number), so its
    // divider after the entity gives way rather than a tile.
    const components = stripTilesFor('components', NONE);
    expect(components.tiles).toHaveLength(STRIP_TILE_LIMIT);
    expect([...components.dividersAfter]).toEqual([]);
    // Build, short of it since the Timeline moved to Concepts, keeps every tile on the strip.
    expect(stripTilesFor('build', NONE).tiles).toHaveLength(11);
  });

  it('gives a divided category one tile less when it overflows, to make room', () => {
    // Draw divides after the highlighter (its fourth tile): with room for five tiles, four and the divider fit.
    const draw = stripTilesFor('draw', { ...NONE, limit: 5 });
    expect(draw.hasMore).toBe(true);
    expect(draw.tiles).toHaveLength(4);
    expect([...draw.dividersAfter]).toEqual(['tools:highlighter']);
  });

  it('spends part-tile slack on a divider rather than a whole tile', () => {
    // Diagram's Popular divides after the diamond (the third tile). With room
    // for 4.26 tiles, four tiles and that divider (4.2) fit.
    const popular = { ...NONE, tiles: diagramPopular };
    const roomy = stripTilesFor('popular', { ...popular, limit: 4.26 });
    expect(roomy.tiles).toHaveLength(4);
    expect([...roomy.dividersAfter]).toEqual(['shapes:diamond']);
    // Without the slack the divider costs the fourth tile, as before.
    expect(stripTilesFor('popular', { ...popular, limit: 4 }).tiles).toHaveLength(3);
  });

  it('drops the dividers before any tile when only the tiles fit', () => {
    const count = tilesForCategory('devices').length;
    const tight = stripTilesFor('devices', { ...NONE, limit: count });
    expect(tight.tiles).toHaveLength(count);
    expect(tight.hasMore).toBe(false);
    expect(tight.dividersAfter.size).toBe(0);
  });

  it('gives no category more than two dividers', () => {
    for (const c of PALETTE_CATEGORIES) {
      expect(tilesForCategory(c.id).filter((t) => t.dividerAfter).length, c.id).toBeLessThanOrEqual(
        2,
      );
    }
  });

  it('drops image tiles when uploads are unavailable', () => {
    for (const c of PALETTE_CATEGORIES) {
      const strip = stripTilesFor(c.id, { hasImage: false });
      expect(
        strip.tiles.some((t) => t.needsImage),
        c.id,
      ).toBe(false);
    }
  });
});

describe('phoneStripTileLimit', () => {
  it('fits the strip to the phone', () => {
    expect(phoneStripTileLimit(390)).toBe(3);
    expect(phoneStripTileLimit(430)).toBe(4);
  });

  it('never drops below two tiles, even on a very narrow screen', () => {
    expect(phoneStripTileLimit(360)).toBe(2);
    expect(phoneStripTileLimit(320)).toBe(2);
  });

  it('caps at the desktop limit however wide it gets', () => {
    expect(phoneStripTileLimit(2000)).toBe(STRIP_TILE_LIMIT);
  });

  it('shows no more tiles than fit', () => {
    // The strip's overhead at 390px (the menu card beside it and its gap,
    // pickers, More, dividers, padding) is 236px, tiles ~38px: the count must
    // fit 390 - 24.
    expect(236 + phoneStripTileLimit(390) * 38).toBeLessThanOrEqual(390 - 24);
  });
});

describe('desktopStripTileLimit', () => {
  it('shows the full twelve on an ordinary desktop window', () => {
    expect(desktopStripTileLimit(1024)).toBe(STRIP_TILE_LIMIT);
    expect(desktopStripTileLimit(1440)).toBe(STRIP_TILE_LIMIT);
  });

  it('sheds tiles on a narrow window so the centred strip clears the menu button', () => {
    // Menu card clearance (116px) on both sides, 280px of strip chrome, ~38px tiles.
    for (const width of [640, 700, 800]) {
      const tiles = desktopStripTileLimit(width);
      expect(tiles).toBeLessThan(STRIP_TILE_LIMIT);
      expect(280 + tiles * 38).toBeLessThanOrEqual(width - 2 * 116);
    }
  });
});

describe('fitStripTiles (measured)', () => {
  it("fits the room left after the strip's own chrome, capped at twelve", () => {
    expect(fitStripTiles({ available: 1000, chrome: 250, pitch: 40 })).toBe(12);
    // Fractional: the part-tile left over can still hold a divider.
    expect(fitStripTiles({ available: 560, chrome: 250, pitch: 40 })).toBe(7.75);
  });

  it('follows a wider chrome (a longer category name) instead of assuming one', () => {
    const narrow = fitStripTiles({ available: 700, chrome: 240, pitch: 38 });
    const wide = fitStripTiles({ available: 700, chrome: 320, pitch: 38 });
    expect(wide).toBeLessThan(narrow);
  });

  it('never drops below two, even with no pitch measured', () => {
    expect(fitStripTiles({ available: 100, chrome: 300, pitch: 38 })).toBe(2);
    expect(fitStripTiles({ available: 900, chrome: 200, pitch: 0 })).toBe(2);
  });
});

describe('stripCrowdsCorners', () => {
  const strip = { left: 300, right: 900 };
  it('is crowded when a corner stack reaches under the strip, with a gap to spare', () => {
    expect(stripCrowdsCorners(strip, [{ left: 890, right: 1180 }])).toBe(true);
    expect(stripCrowdsCorners(strip, [{ left: 905, right: 1180 }])).toBe(true);
    expect(stripCrowdsCorners(strip, [{ left: 910, right: 1180 }])).toBe(false);
  });

  it('ignores an empty corner', () => {
    expect(stripCrowdsCorners(strip, [{ left: 800, right: 800 }])).toBe(false);
  });
});
