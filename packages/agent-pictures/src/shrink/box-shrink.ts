// The small copy a decoder draws into (liveworkspace/docs/specs/021-mcp/mcp.md "Contact sheets"): pixels are handed over
// a row at a time as they are decoded, in any order, and added to the box of the small picture they fall in, so a
// picture of any size costs only the small copy's memory. The boxes are a whole number of pixels wide, so the copy is
// between one and two times the size asked for; the sheet's renderer does the rest.

export type Rgba = { width: number; height: number; data: Uint8Array };

export type ShrinkTo = { width: number; height: number };

/** How much smaller `width` x `height` must be to sit inside `to`; 1 when it already does. */
export const fitScale = (width: number, height: number, to: ShrinkTo): number =>
  Math.min(1, to.width / width, to.height / height);

// The Exif orientations that stand the stored picture on its side, and those whose left or top edge shows at the far end
// (@liveworkspace/render-png's upright.ts has the same table for an <image>).
const sideways = (o: number) => o >= 5;
const leftIsFar = (o: number) => o === 2 || o === 3 || o === 7 || o === 8;
const topIsFar = (o: number) => o === 3 || o === 4 || o === 6 || o === 7;

export type BoxShrink = {
  /** One row of straight RGBA: its pixels lie at `x`, `x + step`, ... on row `y`. */
  row: (
    y: number,
    rgba: Uint8Array | Uint8ClampedArray,
    count: number,
    x?: number,
    step?: number,
  ) => void;
  /** The small copy, upright. */
  done: () => Rgba;
};

/** A small copy of a stored `width` x `height` picture, turned by its Exif `orientation`. */
export function boxShrink(width: number, height: number, to: ShrinkTo, orientation = 1): BoxShrink {
  const turned = sideways(orientation);
  const [shownWidth, shownHeight] = turned ? [height, width] : [width, height];
  const box = Math.max(1, Math.floor(1 / fitScale(shownWidth, shownHeight, to)));
  const w = Math.ceil(shownWidth / box);
  const h = Math.ceil(shownHeight / box);
  // Red, green and blue weighed by their alpha, then the alpha, then how many pixels fell in the box.
  const sums = new Float64Array(w * h * 5);

  const add = (at: number, rgba: Uint8Array | Uint8ClampedArray, i: number) => {
    const a = rgba[i + 3]!;
    sums[at] = sums[at]! + rgba[i]! * a;
    sums[at + 1] = sums[at + 1]! + rgba[i + 1]! * a;
    sums[at + 2] = sums[at + 2]! + rgba[i + 2]! * a;
    sums[at + 3] = sums[at + 3]! + a;
    sums[at + 4] = sums[at + 4]! + 1;
  };

  return {
    row(y, rgba, count, x = 0, step = 1) {
      if (y >= height) return;
      if (orientation === 1) {
        const line = Math.floor(y / box) * w;
        for (let n = 0, px = x; n < count && px < width; n++, px += step)
          add((line + Math.floor(px / box)) * 5, rgba, n * 4);
        return;
      }
      for (let n = 0, px = x; n < count && px < width; n++, px += step) {
        const across = leftIsFar(orientation) ? width - 1 - px : px;
        const down = topIsFar(orientation) ? height - 1 - y : y;
        const [sx, sy] = turned ? [down, across] : [across, down];
        add((Math.floor(sy / box) * w + Math.floor(sx / box)) * 5, rgba, n * 4);
      }
    },
    done() {
      const data = new Uint8Array(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        const alpha = sums[i * 5 + 3]!;
        // A box nothing was drawn in (a file cut short) stays clear.
        if (alpha === 0) continue;
        data[i * 4] = Math.round(sums[i * 5]! / alpha);
        data[i * 4 + 1] = Math.round(sums[i * 5 + 1]! / alpha);
        data[i * 4 + 2] = Math.round(sums[i * 5 + 2]! / alpha);
        // Rounded up, so a box with anything in it is never clear.
        data[i * 4 + 3] = Math.ceil(alpha / sums[i * 5 + 4]!);
      }
      return { width: w, height: h, data };
    },
  };
}
