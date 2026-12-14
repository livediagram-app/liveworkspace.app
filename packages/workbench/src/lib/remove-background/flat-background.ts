// The flat-background key (liveworkspace/docs/specs/011-workbench/remove-background.md "How the cut-out is made"): a logo or a
// graphic on one colour, or a product shot on white, needs no model. When nearly all of the border is one colour,
// that colour is keyed out: everything of it joined to the border, and in a graphic (a few flat colours) the same
// colour enclosed too, such as the inside of an O. The edge ramps over a narrow band of colour distance, so
// anti-aliased edges stay smooth. Pure: the worker hands it the pixels.

/** Share of border pixels within KEY_NEAR of the border's median colour for the ground to count as flat. */
export const KEY_BORDER_SHARE = 0.97;
/** RGB distance (0..441) at or under which a pixel is the ground: fully transparent. */
export const KEY_NEAR = 18;
/** RGB distance at or over which a pixel is the subject: fully opaque. Between the two, a ramp. */
export const KEY_FAR = 48;
/** Share of pixels in the 16 commonest colours (16 levels a channel) for the picture to be a graphic. */
export const KEY_GRAPHIC_SHARE = 0.97;

const channelMedian = (hist: Uint32Array, count: number): number => {
  let seen = 0;
  for (let v = 0; v < 256; v++) {
    seen += hist[v]!;
    if (seen * 2 >= count) return v;
  }
  return 255;
};

/** The ground's colour when the border is flat, else null. */
export function flatGroundColour(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): [number, number, number] | null {
  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) border.push(y * width, y * width + width - 1);
  const hists = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
  for (const p of border) for (let c = 0; c < 3; c++) hists[c]![rgba[p * 4 + c]!]!++;
  const ground: [number, number, number] = [
    channelMedian(hists[0]!, border.length),
    channelMedian(hists[1]!, border.length),
    channelMedian(hists[2]!, border.length),
  ];
  let near = 0;
  for (const p of border) if (distance(rgba, p, ground) <= KEY_NEAR) near++;
  return near / border.length >= KEY_BORDER_SHARE ? ground : null;
}

function distance(rgba: Uint8ClampedArray, p: number, c: readonly number[]): number {
  const dr = rgba[p * 4]! - c[0]!;
  const dg = rgba[p * 4 + 1]! - c[1]!;
  const db = rgba[p * 4 + 2]! - c[2]!;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/** Whether the picture is a graphic: nearly all of it in a few flat colours. */
export function isGraphic(rgba: Uint8ClampedArray): boolean {
  const n = rgba.length / 4;
  if (n === 0) return false;
  const bins = new Uint32Array(4096);
  for (let p = 0; p < n; p++) {
    bins[((rgba[p * 4]! >> 4) << 8) | ((rgba[p * 4 + 1]! >> 4) << 4) | (rgba[p * 4 + 2]! >> 4)]!++;
  }
  const top = [...bins].sort((a, b) => b - a).slice(0, 16);
  return top.reduce((a, b) => a + b, 0) / n >= KEY_GRAPHIC_SHARE;
}

/** The key's alpha (0..255 a pixel) when the picture's ground is flat, else null (the model's turn). */
export function flatBackgroundAlpha(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray | null {
  if (width < 2 || height < 2) return null;
  const ground = flatGroundColour(rgba, width, height);
  if (!ground) return null;
  const n = width * height;
  const dist = new Float32Array(n);
  for (let p = 0; p < n; p++) dist[p] = distance(rgba, p, ground);
  // The ground joined to the border: a flood over pixels short of KEY_FAR, four-way.
  const joined = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  const seed = (p: number) => {
    if (!joined[p] && dist[p]! < KEY_FAR) {
      joined[p] = 1;
      queue[tail++] = p;
    }
  };
  for (let x = 0; x < width; x++) {
    seed(x);
    seed((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    seed(y * width);
    seed(y * width + width - 1);
  }
  while (head < tail) {
    const p = queue[head++]!;
    const x = p % width;
    if (x > 0) seed(p - 1);
    if (x < width - 1) seed(p + 1);
    if (p >= width) seed(p - width);
    if (p < n - width) seed(p + width);
  }
  const enclosedToo = isGraphic(rgba);
  const alpha = new Uint8ClampedArray(n);
  for (let p = 0; p < n; p++) {
    const d = dist[p]!;
    const isGround = joined[p] === 1 || (enclosedToo && d < KEY_FAR);
    alpha[p] = isGround ? Math.round(rampOf(d) * 255) : 255;
  }
  return alpha;
}

const rampOf = (d: number) => Math.min(1, Math.max(0, (d - KEY_NEAR) / (KEY_FAR - KEY_NEAR)));
