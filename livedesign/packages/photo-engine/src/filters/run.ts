// Running a filter on a layer's pixels (docs/specs/031-photo/photo-adjustments.md "Filters": the edge of a layer
// with transparency is treated as its own pixels repeated, never as black). Many filters read their neighbours'
// colour whatever its alpha, and a fully transparent pixel's colour is black: so before a filter runs, the
// transparent pixels it may read take the colour of the nearest pixel that has one, their alpha still 0.
import type { Raster } from '../raster/raster';
import type { FilterContext, FilterDef, FilterParams } from './types';

// How far the colour is spread for a filter that reads the whole layer: those weigh colour by alpha, but for
// Lens Correction's fringes, a few pixels wide.
const WHOLE_LAYER_REACH = 64;

/** Spreads colour into the fully transparent pixels of `r` within `reach` px of others, in place. False when
 *  there was nothing to spread. */
export function spreadEdgeColour(r: Raster, reach: number): boolean {
  const { width: w, height: h, data: d } = r;
  const n = w * h;
  let clear = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] === 0) clear++;
  if (clear === 0 || clear === n) return false;
  const known = new Uint8Array(n);
  let ring: number[] = [];
  for (let p = 0; p < n; p++) if (d[p * 4 + 3] !== 0) known[p] = 1;
  // Each ring takes the colour of the ring before it, so a pixel's colour is a nearest one's.
  const visit = (p: number, next: number[]) => {
    const x = p % w;
    const y = (p - x) / w;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const xx = x + i;
        const yy = y + j;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const q = yy * w + xx;
        if (known[q]) continue;
        known[q] = 1;
        d[q * 4] = d[p * 4]!;
        d[q * 4 + 1] = d[p * 4 + 1]!;
        d[q * 4 + 2] = d[p * 4 + 2]!;
        next.push(q);
      }
  };
  for (let p = 0; p < n; p++) if (d[p * 4 + 3] !== 0) visit(p, ring);
  for (let step = 1; step < reach && ring.length > 0; step++) {
    const next: number[] = [];
    for (const p of ring) visit(p, next);
    ring = next;
  }
  return true;
}

/** `def` run on `src` (which it may change): the edge of transparency repeats the layer's own colour. */
export function runFilter(
  def: FilterDef,
  src: Raster,
  params: FilterParams,
  ctx: FilterContext,
): Raster {
  const margin = def.margin(params);
  const reach = Number.isFinite(margin) ? Math.ceil(margin) : WHOLE_LAYER_REACH;
  const spread = reach > 0 && spreadEdgeColour(src, reach);
  const out = def.run(src, params, ctx);
  // A pixel still transparent keeps no colour that was only lent to it.
  if (spread)
    for (let i = 0; i < out.data.length; i += 4)
      if (out.data[i + 3] === 0) out.data[i] = out.data[i + 1] = out.data[i + 2] = 0;
  return out;
}
