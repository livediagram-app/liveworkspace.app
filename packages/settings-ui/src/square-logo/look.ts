// What a picked logo looks like, for its crop step's Background switch (liveworkspace/docs/specs/003-accounts/accounts.md
// "Padding and background"): whether it has transparent pixels (then it starts Transparent), the colour of its edge
// (an opaque picture starts on it, and the Colour swatch offers it), and whether its mark stands out on each theme's
// surface when nothing is behind it. Read once, from a small copy of the picture, when it is picked.
import { contrastRatio, rgbToHex } from '@liveworkspace/brand/colour';
import type { LogoFill } from './crop';

export const WHITE = '#ffffff';
/** The dark theme's surface the mark must stand out on (slate 900), and the fill offered to a light mark. */
export const DARK_SURFACE = '#0f172a';

/** Graphics need 3:1 against what is behind them (WCAG 1.4.11). */
const LEAST_CONTRAST = 3;
/** A mark stands out when at least this share of it reaches LEAST_CONTRAST: a dark mark with white lettering does. */
const LEAST_SHARE = 0.25;

export type LogoLook = {
  /** Any pixel is less than fully opaque. */
  transparent: boolean;
  /** The edge's main colour, when most of the edge is opaque and half of that is one colour; else null. */
  edge: string | null;
  /** The mark stands out on the light theme's surface (white), and on the dark theme's (slate 900). */
  onLight: boolean;
  onDark: boolean;
};

/** A look that asks for nothing: what a browser that can't read the pixels gets. */
export const PLAIN_LOOK: LogoLook = { transparent: false, edge: null, onLight: true, onDark: true };

/** The look of `width` by `height` RGBA pixels. */
export function analyseLogo(pixels: ArrayLike<number>, width: number, height: number): LogoLook {
  let transparent = false;
  let edgeCount = 0;
  let edgeOpaque = 0;
  // The edge's colours, near ones together (16 steps a channel), so the ground wins over a mark that reaches the edge:
  // an average would mix them into a colour the picture doesn't have, and the padding would show as a ring.
  const edgeBins = new Map<number, { n: number; r: number; g: number; b: number }>();
  let mark = 0;
  let light = 0;
  let dark = 0;
  // Each colour's answer once: a logo has few colours, so the contrast sums stay few.
  const seen = new Map<string, [boolean, boolean]>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      const r = pixels[at] ?? 0;
      const g = pixels[at + 1] ?? 0;
      const b = pixels[at + 2] ?? 0;
      const a = pixels[at + 3] ?? 0;
      if (a < 250) transparent = true;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        edgeCount++;
        if (a >= 250) {
          edgeOpaque++;
          const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
          const bin = edgeBins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
          bin.n++;
          bin.r += r;
          bin.g += g;
          bin.b += b;
          edgeBins.set(key, bin);
        }
      }
      if (a < 128) continue;
      mark++;
      const hex = rgbToHex({ r, g, b });
      let stands = seen.get(hex);
      if (!stands) {
        stands = [
          contrastRatio(hex, WHITE) >= LEAST_CONTRAST,
          contrastRatio(hex, DARK_SURFACE) >= LEAST_CONTRAST,
        ];
        seen.set(hex, stands);
      }
      if (stands[0]) light++;
      if (stands[1]) dark++;
    }
  }
  let edge: string | null = null;
  let main: { n: number; r: number; g: number; b: number } | null = null;
  for (const bin of edgeBins.values()) if (!main || bin.n > main.n) main = bin;
  if (edgeCount && edgeOpaque * 2 >= edgeCount && main && main.n * 2 >= edgeOpaque) {
    const avg = { r: main.r / main.n, g: main.g / main.n, b: main.b / main.n };
    // A near-white edge is white, so the White step shows as chosen.
    edge = Math.min(avg.r, avg.g, avg.b) >= 248 ? WHITE : rgbToHex(avg);
  }
  // Only a transparent picture shows the surface through it; an opaque one carries its own ground.
  const stands = (count: number) => !transparent || !mark || count / mark >= LEAST_SHARE;
  return { transparent, edge, onLight: stands(light), onDark: stands(dark) };
}

/** The Background a picture starts on: Transparent when it has transparent pixels, else its edge's colour (white for
 *  a white-ground logo, as before). */
export const startingFill = (look: LogoLook): LogoFill =>
  look.transparent ? null : (look.edge ?? WHITE);

/** The Colour swatch's colour: the edge's, else slate 900 (a light mark's ground). */
export const sampledColour = (look: LogoLook): string =>
  look.edge && look.edge !== WHITE ? look.edge : DARK_SURFACE;

/** With nothing behind it, which theme the mark is hard to see in and the fill that fixes it; null when it reads on
 *  both, or a fill is behind it. */
export function contrastProblem(
  look: LogoLook,
  fill: LogoFill,
): { theme: 'dark' | 'light'; fix: string } | null {
  if (fill !== null || !look.transparent) return null;
  if (!look.onDark) return { theme: 'dark', fix: WHITE };
  if (!look.onLight) return { theme: 'light', fix: DARK_SURFACE };
  return null;
}

/** The side the look is read at: enough to tell, cheap to sum. */
const LOOK_SIDE = 64;

/** The browser's reading of a decoded picture's look, from a copy of at most LOOK_SIDE a side; PLAIN_LOOK where the
 *  canvas can't be read. */
export function readLook(image: CanvasImageSource & { width: number; height: number }): LogoLook {
  try {
    const k = Math.min(1, LOOK_SIDE / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * k));
    const height = Math.max(1, Math.round(image.height * k));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return PLAIN_LOOK;
    ctx.drawImage(image, 0, 0, width, height);
    return analyseLogo(ctx.getImageData(0, 0, width, height).data, width, height);
  } catch {
    return PLAIN_LOOK;
  }
}
