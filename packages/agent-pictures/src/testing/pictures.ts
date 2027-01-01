// Made-up pictures for the tests: four blocks of colour, red and green above blue and white, in every form a gallery
// holds, the large ones 2160 x 2700. And the reading of what was drawn from them.
import { readFileSync } from 'node:fs';
import { shrinkPng } from '../shrink/png';
import type { Rgba } from '../shrink/box-shrink';

export const fixture = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));

/** A gallery of twelve, large and small, of all four types. */
export const MIXED_GALLERY = [
  'large.png',
  'large.jpg',
  'large.webp',
  'large.gif',
  'progressive.jpg',
  'clear.webp',
  'clear.png',
  'moving.gif',
  'moving.webp',
  'turned.jpg',
  'cmyk.jpg',
  'interlaced.png',
] as const;

/** A PNG's pixels, at its own size. */
export async function pixelsOf(png: Uint8Array): Promise<Rgba> {
  const rgba = await shrinkPng(png, { width: Infinity, height: Infinity }, 1);
  if (!rgba) throw new Error('not a PNG');
  return rgba;
}

export const pixelAt = ({ width, data }: Rgba, x: number, y: number): number[] =>
  Array.from(data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4));

type Colour = 'red' | 'green' | 'blue' | 'white' | 'grey' | 'clear' | 'dark';

/** The nearest name for a pixel. */
export function colourOf([r = 0, g = 0, b = 0, a = 0]: number[]): Colour {
  if (a < 128) return 'clear';
  if (Math.min(r, g, b) > 225) return 'white';
  if (Math.max(r, g, b) - Math.min(r, g, b) < 40) return Math.max(r, g, b) < 60 ? 'dark' : 'grey';
  return r > g && r > b ? 'red' : g > b ? 'green' : 'blue';
}

/** The colour in the middle of each quarter of a box: top left, top right, bottom left, bottom right. */
export function quartersOf(
  rgba: Rgba,
  [left, top, width, height]: [number, number, number, number] = [0, 0, rgba.width, rgba.height],
): Colour[] {
  return [0.25, 0.75].flatMap((v) =>
    [0.25, 0.75].map((u) =>
      colourOf(pixelAt(rgba, Math.floor(left + u * width), Math.floor(top + v * height))),
    ),
  );
}
