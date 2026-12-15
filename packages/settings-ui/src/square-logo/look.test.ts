// A picked logo's look (liveworkspace/docs/specs/003-accounts/accounts.md "Padding and background"): whether it is
// transparent, its edge's colour, whether its mark stands out on each theme's surface, and the background it starts on.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  analyseLogo,
  contrastProblem,
  DARK_SURFACE,
  PLAIN_LOOK,
  readLook,
  sampledColour,
  startingFill,
  WHITE,
} from './look';

type RGBA = [number, number, number, number];

/** A `side` by `side` picture: `mark` in the middle half, `ground` around it. */
function picture(side: number, ground: RGBA, mark: RGBA): Uint8ClampedArray {
  const px = new Uint8ClampedArray(side * side * 4);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const inMark = x >= side / 4 && x < (side * 3) / 4 && y >= side / 4 && y < (side * 3) / 4;
      px.set(inMark ? mark : ground, (y * side + x) * 4);
    }
  }
  return px;
}

const CLEAR: RGBA = [0, 0, 0, 0];

afterEach(() => vi.restoreAllMocks());

describe('analyseLogo', () => {
  it('reads an opaque white-ground logo: not transparent, a white edge, starting on White as before', () => {
    const look = analyseLogo(picture(8, [253, 254, 255, 255], [30, 58, 138, 255]), 8, 8);
    expect(look).toEqual({ transparent: false, edge: WHITE, onLight: true, onDark: true });
    expect(startingFill(look)).toBe(WHITE);
    expect(contrastProblem(look, startingFill(look))).toBeNull();
  });

  it('reads an opaque logo on a coloured ground: it starts on that colour, which the Colour swatch offers', () => {
    const look = analyseLogo(picture(8, [30, 58, 138, 255], [255, 255, 255, 255]), 8, 8);
    expect(look.edge).toBe('#1e3a8a');
    expect(startingFill(look)).toBe('#1e3a8a');
    expect(sampledColour(look)).toBe('#1e3a8a');
  });

  it('takes the edge’s main colour, not a mix with a mark that reaches the edge, so padding shows no ring', () => {
    // An orange ground with a white band down the left column: the average would be a paler orange.
    const px = picture(8, [234, 88, 12, 255], [234, 88, 12, 255]);
    for (let y = 0; y < 8; y++) px.set([255, 255, 255, 255], y * 8 * 4);
    expect(analyseLogo(px, 8, 8).edge).toBe('#ea580c');
  });

  it('starts a picture whose edge has no main colour on White, as before', () => {
    // Blue, white and green columns: of the edge's 28 pixels, 12 blue, 6 white and 10 green, none of them half.
    const px = new Uint8ClampedArray(8 * 8 * 4);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++)
        px.set(
          x < 3 ? [37, 99, 235, 255] : x < 6 ? [255, 255, 255, 255] : [22, 163, 74, 255],
          (y * 8 + x) * 4,
        );
    const look = analyseLogo(px, 8, 8);
    expect(look.edge).toBeNull();
    expect(startingFill(look)).toBe(WHITE);
  });

  it('reads a transparent dark mark: Transparent to start, hard to see in dark mode, fixed by White', () => {
    const look = analyseLogo(picture(8, CLEAR, [15, 23, 42, 255]), 8, 8);
    expect(look).toEqual({ transparent: true, edge: null, onLight: true, onDark: false });
    expect(startingFill(look)).toBeNull();
    expect(sampledColour(look)).toBe(DARK_SURFACE);
    expect(contrastProblem(look, null)).toEqual({ theme: 'dark', fix: WHITE });
    // With White or a colour behind it, it reads.
    expect(contrastProblem(look, WHITE)).toBeNull();
  });

  it('reads a transparent light mark: hard to see in light mode, fixed by a dark colour', () => {
    const look = analyseLogo(picture(8, CLEAR, [250, 250, 250, 255]), 8, 8);
    expect(look.onLight).toBe(false);
    expect(look.onDark).toBe(true);
    expect(contrastProblem(look, null)).toEqual({ theme: 'light', fix: DARK_SURFACE });
  });

  it('reads a transparent mark that stands out on both, and one whose lettering does', () => {
    const red = analyseLogo(picture(8, CLEAR, [220, 38, 38, 255]), 8, 8);
    expect([red.onLight, red.onDark]).toEqual([true, true]);
    expect(contrastProblem(red, null)).toBeNull();
    // Navy with white lettering over a third of it: the lettering stands out in dark mode.
    const px = picture(12, CLEAR, [15, 23, 42, 255]);
    for (let i = 0; i < 12; i++) {
      const at = (4 * 12 + i) * 4;
      if (px[at + 3]) px.set([255, 255, 255, 255], at);
      const at2 = (5 * 12 + i) * 4;
      if (px[at2 + 3]) px.set([255, 255, 255, 255], at2);
    }
    expect(analyseLogo(px, 12, 12).onDark).toBe(true);
  });

  it('takes a picture with no mark, or a half-clear edge, as asking nothing of the edge', () => {
    const empty = analyseLogo(new Uint8ClampedArray(4 * 4 * 4), 4, 4);
    expect(empty).toEqual({ transparent: true, edge: null, onLight: true, onDark: true });
    expect(sampledColour({ ...PLAIN_LOOK, edge: WHITE })).toBe(DARK_SURFACE);
    expect(startingFill(PLAIN_LOOK)).toBe(WHITE);
    // Short pixel data reads as clear.
    expect(analyseLogo([], 2, 2).transparent).toBe(true);
  });

  it('reads a many-coloured picture at the largest side it reads', () => {
    const px = new Uint8ClampedArray(64 * 64 * 4);
    for (let i = 0; i < px.length; i += 4)
      px.set([i % 256, (i * 7) % 256, (i * 13) % 256, i % 3 ? 255 : 0], i);
    const look = analyseLogo(px, 64, 64);
    expect(look.transparent).toBe(true);
  });
});

describe('readLook', () => {
  const image = (width: number, height: number) =>
    Object.assign(document.createElement('img'), { width, height });

  it('reads a copy of at most 64 pixels a side from the canvas', () => {
    const getImageData = vi.fn((_x: number, _y: number, w: number, h: number) => ({
      data: picture(w, CLEAR, [15, 23, 42, 255]).slice(0, w * h * 4),
    }));
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage,
      getImageData,
    } as unknown as CanvasRenderingContext2D);
    const look = readLook(image(640, 640));
    expect(drawImage.mock.calls[0]!.slice(1)).toEqual([0, 0, 64, 64]);
    expect(look.onDark).toBe(false);
    // A small picture is read at its own size.
    readLook(image(20, 10));
    expect(getImageData).toHaveBeenLastCalledWith(0, 0, 20, 10);
  });

  it('asks nothing where the canvas can’t be read', () => {
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(readLook(image(10, 10))).toBe(PLAIN_LOOK);
    getContext.mockReturnValue({
      drawImage: vi.fn(),
      getImageData: () => {
        throw new Error('tainted');
      },
    } as unknown as CanvasRenderingContext2D);
    expect(readLook(image(10, 10))).toBe(PLAIN_LOOK);
  });
});
