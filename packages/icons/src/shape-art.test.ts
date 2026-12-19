import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

import { ICON_CATALOG_1 } from './icon-catalog-1';
import { ICON_CATALOG_2 } from './icon-catalog-2';
import { ICON_CATALOG_3 } from './icon-catalog-3';
import {
  iconShapeArt,
  iconShapeBounds,
  iconShapeMarkup,
  iconShapeViewBox,
  MIN_SHAPE_EXTENT,
  pathIsClosed,
  primIsClosed,
} from './shape-art';
import type { IconPrim } from './types';

// livediagram/docs/specs/004-interface-design/iconography.md "Acts as a shape": the glyph's own ink box, and which
// outlines are closed so they take the fill.

describe('pathIsClosed', () => {
  it('is closed only when every subpath ends in Z', () => {
    expect(pathIsClosed('M2 2H22V22H2Z')).toBe(true);
    expect(pathIsClosed('m2 2h20v20h-20z')).toBe(true);
    expect(pathIsClosed('M2 2H22V22H2Z M6 6H10V10H6Z')).toBe(true);
    expect(pathIsClosed('M2 2H22V22H2Z M6 6L10 10')).toBe(false);
    expect(pathIsClosed('M2 2L22 22')).toBe(false);
    expect(pathIsClosed('M2 2')).toBe(false);
    expect(pathIsClosed('')).toBe(false);
  });

  it('reads arcs, curves and exponents as numbers, not commands', () => {
    expect(
      pathIsClosed(
        'M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z',
      ),
    ).toBe(true);
    expect(pathIsClosed('M1e-3 0C1 1 2 2 3 3S4 4 5 5Q6 6 7 7T8 8Z')).toBe(true);
  });

  it('scans a long path in linear time', () => {
    const d = 'M0 0' + ' l1 1e-1 a1 1 0 0 1 1 1'.repeat(20_000) + 'Z';
    expect(cpuMsOf(() => pathIsClosed(d))).toBeLessThan(cpuBudgetMs(50));
  });
});

describe('primIsClosed', () => {
  it('closes rects, circles, ellipses, polygons and closed paths; not lines, polylines or text', () => {
    const closed: IconPrim[] = [
      { t: 'rect', x: 1, y: 1, w: 2, h: 2 },
      { t: 'circle', cx: 1, cy: 1, r: 1 },
      { t: 'ellipse', cx: 1, cy: 1, rx: 1, ry: 2 },
      { t: 'polygon', points: '1 1 2 2 1 3' },
      { t: 'path', d: 'M1 1L2 2L1 3Z' },
    ];
    const open: IconPrim[] = [
      { t: 'line', x1: 0, y1: 0, x2: 1, y2: 1 },
      { t: 'polyline', points: '1 1 2 2' },
      { t: 'path', d: 'M1 1L2 2' },
      { t: 'text', text: 'x', x: 12, y: 12, size: 10 },
    ];
    expect(closed.every(primIsClosed)).toBe(true);
    expect(open.some(primIsClosed)).toBe(false);
  });
});

describe('iconShapeBounds', () => {
  it('is the ink box with no grid margin', () => {
    const prims: IconPrim[] = [{ t: 'rect', x: 2, y: 4, w: 20, h: 16 }];
    expect(iconShapeBounds(prims)).toEqual({ minX: 2, minY: 4, maxX: 22, maxY: 20 });
    expect(iconShapeViewBox(prims)).toBe('2 4 20 16');
  });

  it('widens a glyph flat on one axis, centred on its ink', () => {
    const prims: IconPrim[] = [{ t: 'line', x1: 5, y1: 12, x2: 19, y2: 12 }];
    expect(iconShapeViewBox(prims)).toBe(`5 ${12 - MIN_SHAPE_EXTENT / 2} 14 ${MIN_SHAPE_EXTENT}`);
  });

  it('is null for a text glyph and for no geometry, and caches per prim list', () => {
    expect(iconShapeBounds([{ t: 'text', text: 'x', x: 12, y: 12, size: 10 }])).toBeNull();
    expect(iconShapeBounds([])).toBeNull();
    expect(iconShapeArt([])).toBeUndefined();
    const prims: IconPrim[] = [{ t: 'circle', cx: 12, cy: 12, r: 10 }];
    expect(iconShapeBounds(prims)).toBe(iconShapeBounds(prims));
  });
});

describe('iconShapeMarkup', () => {
  it('leaves open primitives unfilled and closed ones to the wrapper', () => {
    const prims: IconPrim[] = [
      { t: 'rect', x: 2, y: 4, w: 20, h: 16 },
      { t: 'line', x1: 2, y1: 8, x2: 22, y2: 8 },
    ];
    expect(iconShapeMarkup(prims)).toBe(
      '<rect x="2" y="4" width="20" height="16"/><line x1="2" y1="8" x2="22" y2="8" fill="none"/>',
    );
    expect(iconShapeMarkup(prims)).toBe(iconShapeMarkup(prims));
  });
});

describe('every line-art glyph in the Icons catalogue', () => {
  const lineArt = [...ICON_CATALOG_1, ...ICON_CATALOG_2, ...ICON_CATALOG_3].filter(
    (i) => !i.prims.some((p) => p.t === 'text'),
  );

  it('has finite, non-empty Shape-mode bounds and draws markup', () => {
    expect(lineArt.length).toBeGreaterThan(100);
    for (const icon of lineArt) {
      const b = iconShapeBounds(icon.prims);
      expect(b, icon.id).not.toBeNull();
      const { minX, minY, maxX, maxY } = b!;
      expect([minX, minY, maxX, maxY].every(Number.isFinite), icon.id).toBe(true);
      expect(maxX - minX, icon.id).toBeGreaterThanOrEqual(MIN_SHAPE_EXTENT);
      expect(maxY - minY, icon.id).toBeGreaterThanOrEqual(MIN_SHAPE_EXTENT);
      const art = iconShapeArt(icon.prims);
      expect(art?.markup.length, icon.id).toBeGreaterThan(0);
      expect(art?.viewBox.split(' ').map(Number).every(Number.isFinite), icon.id).toBe(true);
    }
  });
});
