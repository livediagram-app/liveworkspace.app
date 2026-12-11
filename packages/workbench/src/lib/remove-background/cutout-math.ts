// The arithmetic of a cut-out (liveworkspace/docs/specs/011-workbench/remove-background.md "How the cut-out is made"), pure so it
// is tested without a browser: the model's input tensor, its mask, the alpha scaled to the cut-out, and the cut-out's
// size. The worker (remove-background.worker.ts) runs them; nothing here touches the page.

/** The model's fixed input, square (blueprint "Performance and limits"). */
export const MODEL_SIZE = 1024;
/** The cut-out's longest side at most: slide-sized with room to crop, and it bounds the worker's memory. */
export const CUTOUT_MAX_EDGE = 2560;
/** How much smaller each try is while the PNG is over the gallery's per-picture cap. */
export const CUTOUT_STEP = 0.75;
/** Mean alpha under this share: no subject was found, so no cut-out is made. */
export const MIN_SUBJECT_SHARE = 0.005;

/** A picture's RGBA at MODEL_SIZE square as the model's input: planar RGB, each value v / 255 - 0.5 (IS-Net's
 *  mean 0.5, std 1). */
export function modelInput(rgba: Uint8ClampedArray): Float32Array {
  const plane = MODEL_SIZE * MODEL_SIZE;
  if (rgba.length !== plane * 4) throw new Error('model input must be MODEL_SIZE square');
  const out = new Float32Array(plane * 3);
  for (let i = 0; i < plane; i++) {
    out[i] = rgba[i * 4]! / 255 - 0.5;
    out[plane + i] = rgba[i * 4 + 1]! / 255 - 0.5;
    out[2 * plane + i] = rgba[i * 4 + 2]! / 255 - 0.5;
  }
  return out;
}

/** The model's output scaled to 0..1 by its own lowest and highest values (as IS-Net's reference code does). A flat
 *  output is no subject: all zero. */
export function maskFromOutput(output: ArrayLike<number>): Float32Array {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < output.length; i++) {
    const v = output[i]!;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const mask = new Float32Array(output.length);
  const span = hi - lo;
  if (!(span > 1e-6)) return mask;
  for (let i = 0; i < output.length; i++) mask[i] = (output[i]! - lo) / span;
  return mask;
}

/** A 0..1 mask of `sw` by `sh` scaled bilinearly to `dw` by `dh`, as 0..255 alpha. */
export function scaleAlpha(
  mask: Float32Array,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(dw * dh);
  const fx = sw / dw;
  const fy = sh / dh;
  for (let y = 0; y < dh; y++) {
    const sy = Math.min(Math.max((y + 0.5) * fy - 0.5, 0), sh - 1);
    const y0 = Math.floor(sy);
    const y1 = Math.min(y0 + 1, sh - 1);
    const wy = sy - y0;
    for (let x = 0; x < dw; x++) {
      const sx = Math.min(Math.max((x + 0.5) * fx - 0.5, 0), sw - 1);
      const x0 = Math.floor(sx);
      const x1 = Math.min(x0 + 1, sw - 1);
      const wx = sx - x0;
      const top = mask[y0 * sw + x0]! * (1 - wx) + mask[y0 * sw + x1]! * wx;
      const bottom = mask[y1 * sw + x0]! * (1 - wx) + mask[y1 * sw + x1]! * wx;
      out[y * dw + x] = Math.round((top * (1 - wy) + bottom * wy) * 255);
    }
  }
  return out;
}

/** Multiplies each pixel's own alpha by `alpha` (0..255), in place. */
export function applyAlpha(rgba: Uint8ClampedArray, alpha: Uint8ClampedArray): void {
  for (let i = 0; i < alpha.length; i++) {
    rgba[i * 4 + 3] = Math.round((rgba[i * 4 + 3]! * alpha[i]!) / 255);
  }
}

/** The share of the picture kept: the mean alpha, 0..1. */
export function subjectShare(alpha: Uint8ClampedArray): number {
  if (alpha.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < alpha.length; i++) sum += alpha[i]!;
  return sum / (alpha.length * 255);
}

export type Size = { width: number; height: number };

/** The cut-out's size: the picture's own, no larger than `maxEdge` on its longer side, proportions kept. */
export function cutoutSize(width: number, height: number, maxEdge = CUTOUT_MAX_EDGE): Size {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** The next, smaller try when the PNG is over the cap; null once it cannot get smaller. */
export function nextCutoutSize(size: Size): Size | null {
  if (size.width <= 1 && size.height <= 1) return null;
  // Every side over one pixel shrinks by at least one, so the steps always end.
  const step = (side: number) => Math.max(1, Math.min(side - 1, Math.round(side * CUTOUT_STEP)));
  return { width: step(size.width), height: step(size.height) };
}
