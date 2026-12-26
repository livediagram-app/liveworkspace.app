import { describe, expect, it } from 'vitest';
import { createRaster, pixelAt, setPixel, solidRaster, type Raster } from '../raster/raster';
import { FILTERS, filterDefaults } from './catalogue';
import { runFilter, spreadEdgeColour } from './run';
import type { FilterContext } from './types';

const ctx = (extra: Partial<FilterContext> = {}): FilterContext => ({
  seed: 7,
  foreground: [0, 0, 0],
  background: [255, 255, 255],
  ...extra,
});

/** A solid square cut out of nothing. */
function cutOut(rgb: [number, number, number] = [200, 150, 100]): Raster {
  const r = createRaster(24, 24);
  for (let y = 8; y < 16; y++) for (let x = 8; x < 16; x++) setPixel(r, x, y, [...rgb, 255]);
  return r;
}

const run = (id: string, src: Raster, params: Record<string, unknown> = {}, c = ctx()) =>
  runFilter(FILTERS[id]!, src, { ...filterDefaults(FILTERS[id]!), ...params }, c);

describe('a filter beside transparency', () => {
  it('repeats the layer’s own colour, never black', () => {
    for (const id of [
      'sharpen',
      'sharpen-more',
      'minimum',
      'maximum',
      'median',
      'despeckle',
      'dust-scratches',
      'surface-blur',
      'reduce-noise',
      'oil-paint',
      'custom',
    ]) {
      const out = run(id, cutOut(), { radius: 3, threshold: 255 });
      for (const [x, y] of [
        [8, 8],
        [15, 12],
        [11, 15],
      ] as const) {
        const [r, g, b, a] = pixelAt(out, x, y);
        expect(a, id).toBe(255);
        for (const [v, want] of [
          [r, 200],
          [g, 150],
          [b, 100],
        ] as const)
          expect(Math.abs(v - want), `${id} at ${x},${y}`).toBeLessThanOrEqual(2);
      }
      // What was see-through still is, and holds no colour lent to it.
      expect(pixelAt(out, 7, 8), id).toEqual([0, 0, 0, 0]);
    }
  });

  it('finds no edge round a flat shape', () => {
    expect(pixelAt(run('find-edges', cutOut()), 8, 8)).toEqual([255, 255, 255, 255]);
    expect(pixelAt(run('emboss', cutOut()), 8, 8)).toEqual([128, 128, 128, 255]);
  });

  it('spreads the nearest colour, only as far as asked', () => {
    const r = createRaster(9, 1);
    setPixel(r, 0, 0, [10, 0, 0, 255]);
    setPixel(r, 8, 0, [90, 0, 0, 255]);
    expect(spreadEdgeColour(r, 2)).toBe(true);
    expect([1, 2, 3, 6, 7].map((x) => pixelAt(r, x, 0)[0])).toEqual([10, 10, 0, 90, 90]);
    expect(spreadEdgeColour(solidRaster(3, 3, [1, 2, 3, 255]), 2)).toBe(false);
    expect(spreadEdgeColour(createRaster(3, 3), 2)).toBe(false);
  });
});

describe('a filter run on part of the photo', () => {
  // The bottom right quarter of a photo, with a stripe down it.
  const part = () => {
    const r = solidRaster(20, 20, [50, 50, 50, 255]);
    for (let y = 0; y < 20; y++) setPixel(r, 7, y, [250, 250, 250, 255]);
    return r;
  };
  const at = { photo: { width: 200, height: 200, x: 180, y: 180 } };

  it('distorts a selection about its own middle', () => {
    for (const id of ['pinch', 'twirl', 'spherize'])
      expect(run(id, part(), {}, ctx(at)).data, id).not.toEqual(part().data);
  });

  it('keeps to the photo’s middle when the layer reaches past the photo', () => {
    const c = ctx({ photo: { width: 20, height: 20, x: -10, y: 0 } });
    const r = createRaster(30, 20);
    for (let y = 0; y < 20; y++)
      for (let x = 0; x < 30; x++) setPixel(r, x, y, [x * 8, y * 8, 0, 255]);
    const out = run('pinch', { ...r, data: r.data.slice() }, { amount: 80 }, c);
    // Outside the photo's own circle nothing moves.
    expect(pixelAt(out, 5, 10)).toEqual(pixelAt(r, 5, 10));
    expect(pixelAt(out, 14, 10)).not.toEqual(pixelAt(r, 14, 10));
  });

  it('corrects the lens as the part lies in the photo', () => {
    const grey = solidRaster(20, 20, [200, 200, 200, 255]);
    const whole = solidRaster(200, 200, [200, 200, 200, 255]);
    const c = ctx({ photo: { width: 200, height: 200, x: 0, y: 0 } });
    const all = run('lens-correction', whole, { vignette: -50 }, c);
    const some = run('lens-correction', grey, { vignette: -50 }, ctx(at));
    expect(pixelAt(some, 19, 19)).toEqual(pixelAt(all, 199, 199));
  });

  it('reads as far as it reaches', () => {
    expect(FILTERS.ripple!.margin({ amount: 999, size: 'large' })).toBeGreaterThanOrEqual(80);
    expect(FILTERS['glowing-edges']!.margin({ width: 1, smoothness: 15 })).toBeGreaterThan(15);
  });
});
