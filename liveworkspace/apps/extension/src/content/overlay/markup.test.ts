import { describe, expect, it } from 'vitest';
import { arrowHead, isShape, pixelate } from './markup';

function image(
  width: number,
  height: number,
  at: (x: number, y: number) => [number, number, number, number],
) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(at(x, y), (y * width + x) * 4);
  return data;
}
const px = (data: Uint8ClampedArray, width: number, x: number, y: number) => [
  ...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4),
];

describe('pixelate', () => {
  it('turns each cell into its average colour', () => {
    // A 4x2 checker of black and white: each 2x2 cell averages to mid grey.
    const data = image(4, 2, (x, y) => ((x + y) % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255]));
    pixelate(data, 4, 2, { x: 0, y: 0, w: 4, h: 2 }, 2);
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 4; x++) expect(px(data, 4, x, y)).toEqual([128, 128, 128, 255]);
  });

  it('touches only the area asked for', () => {
    const data = image(6, 6, (x) => [x * 40, 0, 0, 255]);
    pixelate(data, 6, 6, { x: 2, y: 2, w: 2, h: 2 }, 2);
    expect(px(data, 6, 0, 0)).toEqual([0, 0, 0, 255]);
    expect(px(data, 6, 5, 5)).toEqual([200, 0, 0, 255]);
    expect(px(data, 6, 2, 2)).toEqual([100, 0, 0, 255]);
    expect(px(data, 6, 3, 3)).toEqual([100, 0, 0, 255]);
    expect(px(data, 6, 4, 2)).toEqual([160, 0, 0, 255]);
  });

  it('copes with ragged edges, areas past the image and fractional cells', () => {
    const data = image(5, 5, (x, y) => [x * 10, y * 10, 0, 255]);
    pixelate(data, 5, 5, { x: 3, y: 3, w: 10, h: 10 }, 2.4);
    // A 2x2 cell at (3,3): x 3..4, y 3..4.
    expect(px(data, 5, 4, 4)).toEqual([35, 35, 0, 255]);
    expect(px(data, 5, 2, 2)).toEqual([20, 20, 0, 255]);
  });

  it('leaves no text readable: every pixel of a cell matches', () => {
    const data = image(20, 20, (x, y) => [
      (x * 37 + y * 11) % 256,
      (x * 7) % 256,
      (y * 13) % 256,
      255,
    ]);
    pixelate(data, 20, 20, { x: 0, y: 0, w: 20, h: 20 }, 10);
    expect(px(data, 20, 0, 0)).toEqual(px(data, 20, 9, 9));
    expect(px(data, 20, 10, 10)).toEqual(px(data, 20, 19, 19));
  });
});

describe('arrowHead', () => {
  it('points its barbs back along the shaft, either side of it', () => {
    const [a, b] = arrowHead({ x: 0, y: 0 }, { x: 100, y: 0 }, 10);
    expect(a.x).toBeLessThan(100);
    expect(b.x).toBeLessThan(100);
    expect(a.y).toBeCloseTo(-b.y);
    expect(Math.hypot(100 - a.x, a.y)).toBeCloseTo(10);
  });
});

describe('isShape', () => {
  it('drops marks too small to mean anything', () => {
    expect(isShape({ tool: 'box', rect: { x: 0, y: 0, w: 3, h: 40 } })).toBe(false);
    expect(isShape({ tool: 'blur', rect: { x: 0, y: 0, w: 4, h: 4 } })).toBe(true);
    expect(isShape({ tool: 'arrow', from: { x: 0, y: 0 }, to: { x: 3, y: 3 } })).toBe(false);
    expect(isShape({ tool: 'arrow', from: { x: 0, y: 0 }, to: { x: 30, y: 0 } })).toBe(true);
    expect(isShape({ tool: 'text', at: { x: 0, y: 0 }, text: '   ' })).toBe(false);
    expect(isShape({ tool: 'text', at: { x: 0, y: 0 }, text: 'Ours are extra' })).toBe(true);
  });
});
