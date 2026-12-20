import { describe, expect, it } from 'vitest';
import { cpuGrowthRatio, cpuMsOf, cpuRatioCeiling } from '@liveworkspace/vitest-config/cpu-time';
import { BACKGROUND_PATTERNS } from '@liveworkspace/model-core/basics';
import {
  applyAlpha,
  createCanvasBackgrounds,
  PATTERN_MIN_SCALE,
  safeCssColor,
  surroundPatternScale,
  scaleBackgroundSize,
  svgTileUrl,
  worldPatternOrigin,
} from './canvas-backgrounds';

// The shared builders (each editor's lib/canvas-backgrounds.ts binds them and keeps its own suite over its
// patterns). These pin the shared behaviour: every pattern yields a style and a tile, a seasonal motif wins over
// the switch, and an editor without isometric paper draws a stored 'isometric' as the grid.
const SEASONAL = { w: 10, h: 12, inner: "<path d='M0 0' stroke='#fff'/>" };
const seasonalPatternTile = (pattern: string) => (pattern === 'sparkles' ? SEASONAL : null);
const PATTERNS = [...BACKGROUND_PATTERNS, 'isometric', 'unknown-kind'];
const withIso = createCanvasBackgrounds<string>({ seasonalPatternTile, isometric: true });
const without = createCanvasBackgrounds<string>({ seasonalPatternTile });
const OFF = { x: 3, y: 4 };

describe('createCanvasBackgrounds', () => {
  it('builds a style and a tile for every pattern', () => {
    for (const p of PATTERNS) {
      const style = withIso.tabBackgroundStyle(p, OFF, '#ffffff', '#000000', 0.5, 2);
      expect(style.backgroundColor).toBe('rgba(255, 255, 255, 0.5)');
      without.tabBackgroundStyle(p, OFF, '#ffffff', '#000000');
      const tile = withIso.backgroundPatternTile(p, '#000000', 0.5, 2);
      if (tile) expect(tile.width).toBeGreaterThan(0);
      without.backgroundPatternTile(p, '#000000');
    }
  });

  it('draws isometric paper only where the editor has it', () => {
    const grid = without.tabBackgroundStyle('grid', OFF, '#fff', '#000');
    expect(without.tabBackgroundStyle('isometric', OFF, '#fff', '#000')).toEqual(grid);
    expect(withIso.tabBackgroundStyle('isometric', OFF, '#fff', '#000')).not.toEqual(grid);
    expect(without.backgroundPatternTile('isometric', '#000')).toEqual(
      without.backgroundPatternTile('grid', '#000'),
    );
    expect(withIso.backgroundPatternTile('isometric', '#000')?.width).toBe(28);
  });

  it('takes the seasonal motif first, on both paths', () => {
    expect(withIso.tabBackgroundStyle('sparkles', OFF, '#fff', '#000').backgroundImage).toBe(
      svgTileUrl(SEASONAL),
    );
    expect(withIso.backgroundPatternTile('sparkles', '#000', 1, 1)).toEqual({
      width: 10,
      height: 12,
      content: SEASONAL.inner,
    });
  });

  it('draws at the pattern size alone without a zoom, and with the zoom on a canvas', () => {
    const at = (zoom?: number) =>
      withIso.tabBackgroundStyle('grid', OFF, '#fff', '#000', 1, 2, zoom).backgroundSize;
    expect(at()).toBe('48px 48px');
    expect(at(1)).toBe('48px 48px');
    expect(at(0.5)).toBe('24px 24px');
    // 2 x 0.1 = 0.2 doubles twice to 0.8.
    expect(at(0.1)).toBe(`${24 * 0.8}px ${24 * 0.8}px`);
  });

  // The dots a thinned grid keeps are dots the unthinned grid drew, so an element on a dot stays on it as the
  // zoom crosses a thinning step (docs/specs/008-canvas/canvas-and-palette.md "Canvas").
  it('keeps the dots that stay on the same dots when it thins', () => {
    const origin = { x: 37.5, y: -11 };
    for (const size of [0.5, 1, 1.5])
      for (const zoom of [0.1, 0.17, 0.26, 0.4, 0.6]) {
        const style = withIso.tabBackgroundStyle('grid', origin, '#fff', '#000', 1, size, zoom);
        const tile = parseFloat(String(style.backgroundSize));
        const [x, y] = String(style.backgroundPosition).split(' ').map(parseFloat) as [
          number,
          number,
        ];
        // Unthinned: a 24 * size * zoom tile at the origin, its dot in the middle.
        const step = 24 * size * zoom;
        expect(tile / step).toBeCloseTo(2 ** Math.round(Math.log2(tile / step)));
        for (const [pos, o] of [
          [x, origin.x],
          [y, origin.y],
        ] as const) {
          const dot = pos + tile / 2;
          const cells = (dot - (o + step / 2)) / step;
          expect(cells).toBeCloseTo(Math.round(cells));
        }
      }
    // Unthinned, the tile sits at the origin as before.
    expect(
      withIso.tabBackgroundStyle('grid', origin, '#fff', '#000', 1, 1, 1).backgroundPosition,
    ).toBe('37.5px -11px');
  });

  it('thins the other patterns from their own origin', () => {
    const style = withIso.tabBackgroundStyle('graph', OFF, '#fff', '#000', 1, 1, 0.1);
    expect(style.backgroundSize).toBe(`${24 * 0.8}px ${24 * 0.8}px, ${24 * 0.8}px ${24 * 0.8}px`);
    expect(style.backgroundPosition).toBe('0px 4px, 3px 0px');
  });

  // Bricks drew as repeating gradients whose stops and stagger were fixed px, so a pattern size or a zoom
  // shrank the tile but not the courses, and the second course never sat half a brick along.
  it('draws bricks as one staggered tile that scales with the size and the zoom', () => {
    const style = withIso.tabBackgroundStyle('bricks', OFF, '#fff', '#000');
    const tile = withIso.backgroundPatternTile('bricks', '#000');
    expect(style.backgroundSize).toBe('36px 36px');
    expect(style.backgroundPosition).toBe('3px 4px');
    // One layer, the same running bond the export draws: a joint at 0 in the top course, at 18.5 below.
    expect(style.backgroundImage).toContain('M0.5 0 V18 M18.5 18 V36');
    expect(tile?.content).toContain('M0.5 0 V18 M18.5 18 V36');
    expect(tile).toMatchObject({ width: 36, height: 36 });
    expect(withIso.tabBackgroundStyle('bricks', OFF, '#fff', '#000', 1, 1.5).backgroundSize).toBe(
      '54px 54px',
    );
    expect(
      withIso.tabBackgroundStyle('bricks', OFF, '#fff', '#000', 1, 1, 0.5).backgroundSize,
    ).toBe('18px 18px');
    // 10% would draw it at 3.6px; it doubles three times instead.
    expect(
      withIso.tabBackgroundStyle('bricks', OFF, '#fff', '#000', 1, 1, 0.1).backgroundSize,
    ).toBe(`${36 * 0.8}px ${36 * 0.8}px`);
  });

  it('scales the tile content with the pattern size', () => {
    expect(withIso.backgroundPatternTile('lines', '#000', 1, 2)?.content).toMatch(
      /^<g transform='scale\(2\)'>/,
    );
    expect(withIso.backgroundPatternTile('blank', '#000')).toBeNull();
  });
});

describe('the shared helpers', () => {
  it('keeps only plain colours', () => {
    expect(safeCssColor('#abc')).toBe('#abc');
    expect(safeCssColor('red"/><script>')).toBe('transparent');
  });

  it('fades a hex colour and leaves the rest', () => {
    expect(applyAlpha('#ff0000', 1)).toBe('#ff0000');
    expect(applyAlpha('#ff0000', 0.5)).toBe('rgba(255, 0, 0, 0.5)');
    expect(applyAlpha('red', 0.5)).toBe('red');
  });

  it('scales every px length of a background size', () => {
    expect(scaleBackgroundSize('24px 24px, 120px 120px', 2)).toBe('48px 48px, 240px 240px');
    expect(scaleBackgroundSize('1.5px 0.25px', 2)).toBe('3px 0.5px');
    expect(scaleBackgroundSize('12.3.4px', 2)).toBe('12.6.8px');
    expect(scaleBackgroundSize('x5px', 3)).toBe('x15px');
  });

  // A long run of digits with no px used to be rescanned from every digit (quadratic). Four times the
  // input must cost about four times the CPU, never sixteen; a quadratic scan reads 16 here.
  it('reads a long run of digits with no px in linear time', () => {
    const spec = (n: number) => '0'.repeat(n) + 'x';
    const small = spec(20_000);
    const large = spec(80_000);
    const time = (s: string) => () =>
      cpuMsOf(() => {
        for (let i = 0; i < 4; i++) scaleBackgroundSize(s, 2);
      });
    expect(cpuGrowthRatio(time(small), time(large), { ceiling: cpuRatioCeiling(8) })).toBeLessThan(
      cpuRatioCeiling(8),
    );
  });

  it('memoises a tile url per tile object', () => {
    expect(svgTileUrl(SEASONAL)).toBe(svgTileUrl(SEASONAL));
    expect(svgTileUrl(SEASONAL)).toContain('%23fff');
  });

  it('scales the surround with the zoom while its tiles are big enough', () => {
    expect(surroundPatternScale(1, 1)).toBe(1);
    expect(surroundPatternScale(1, 0.6)).toBeCloseTo(0.6);
    expect(surroundPatternScale(2, 3)).toBe(6);
    expect(surroundPatternScale(1, PATTERN_MIN_SCALE)).toBe(PATTERN_MIN_SCALE);
  });

  it('drops every other dot each time they would crowd, so 10% never draws a moire', () => {
    // 24px dots at 10% would be 2.4px apart; doubled three times they are 19.2px apart.
    expect(surroundPatternScale(1, 0.1)).toBeCloseTo(0.8);
    for (const zoom of [0.1, 0.13, 0.2, 0.3, 0.45, 0.49])
      for (const size of [0.5, 1, 2]) {
        const s = surroundPatternScale(size, zoom);
        expect(s).toBeGreaterThanOrEqual(PATTERN_MIN_SCALE);
        expect(s).toBeLessThan(2 * PATTERN_MIN_SCALE + 1e-9);
        // A whole power of two of the zoomed tile: the dots that stay are the same world dots.
        expect(Math.log2(s / (size * zoom)) % 1).toBeCloseTo(0);
      }
  });

  it('leaves a broken zoom alone', () => {
    expect(surroundPatternScale(1, 0)).toBe(1);
    expect(surroundPatternScale(1, -1)).toBe(1);
    expect(surroundPatternScale(1, Number.NaN)).toBe(1);
    expect(surroundPatternScale(1, Number.POSITIVE_INFINITY)).toBe(1);
  });

  it('places the pattern origin in world space', () => {
    expect(worldPatternOrigin({ x: 10, y: 20 }, 1, { w: 100, h: 50 })).toEqual({ x: 10, y: 20 });
    expect(worldPatternOrigin({ x: 0, y: 0 }, 0.5, { w: 100, h: 50 })).toEqual({ x: 25, y: 12.5 });
  });
});
