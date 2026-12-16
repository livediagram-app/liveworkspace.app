// @vitest-environment jsdom
// Turning a card's picture (docs/specs/026-plan/item-types.md "Turning a picture"): a JPEG keeps every byte but its
// Exif Orientation, anything else is redrawn as a lossless PNG, and only a PNG too big to upload becomes one JPEG.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES, jpegOrientation, orientationSegment } from '@liveworkspace/media';
import { TURN_JPEG_QUALITY, turnMatrix, turnedPicture, type TurnCanvas } from './picture-turn';

const SOI = [0xff, 0xd8];
const BODY = [0xff, 0xdb, 0x00, 0x03, 0x01, 0xff, 0xda, 0x00, 0x02, 0x09, 0x08, 0xff, 0xd9];
const jpeg = (...head: number[][]) =>
  new Blob([new Uint8Array([...SOI, ...head.flat(), ...BODY])], { type: 'image/jpeg' });
const bytesOf = async (b: Blob) => new Uint8Array(await b.arrayBuffer());
const PNG = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' });

afterEach(() => vi.unstubAllGlobals());

describe('turnMatrix', () => {
  // Where the seen corner (x, y) of a w × h picture lands.
  const land = (m: number[], x: number, y: number) => [
    m[0]! * x + m[2]! * y + m[4]!,
    m[1]! * x + m[3]! * y + m[5]!,
  ];

  it('turns right onto a canvas of swapped sides: the top left goes top right', () => {
    const { width, height, matrix } = turnMatrix('right', 4, 3);
    expect([width, height]).toEqual([3, 4]);
    expect(land(matrix, 0, 0)).toEqual([3, 0]);
    expect(land(matrix, 4, 3)).toEqual([0, 4]);
  });

  it('turns left: the top left goes bottom left', () => {
    const { width, height, matrix } = turnMatrix('left', 4, 3);
    expect([width, height]).toEqual([3, 4]);
    expect(land(matrix, 0, 0)).toEqual([0, 4]);
    expect(land(matrix, 4, 3)).toEqual([3, 0]);
  });

  it('flips left to right on the same canvas', () => {
    const { width, height, matrix } = turnMatrix('flip', 4, 3);
    expect([width, height]).toEqual([4, 3]);
    expect(land(matrix, 0, 0)).toEqual([4, 0]);
    expect(land(matrix, 4, 3)).toEqual([0, 3]);
  });
});

describe('turnedPicture', () => {
  const never: TurnCanvas = vi.fn(async () => {
    throw new Error('a JPEG is never redrawn');
  });

  it('rewrites a JPEG’s orientation alone, never drawing it', async () => {
    const file = await turnedPicture(jpeg(), 'right', 'photo.jpeg', never);
    expect(file!.type).toBe('image/jpeg');
    expect(file!.name).toBe('photo.jpg');
    const out = await bytesOf(file!);
    expect(jpegOrientation(out)).toBe(6);
    expect(Array.from(out.slice(-BODY.length))).toEqual(BODY);
    // Turned back, it is the picture it was, byte for byte.
    const back = await turnedPicture(file!, 'left', 'photo.jpg', never);
    expect(Array.from(await bytesOf(back!))).toEqual([...SOI, ...BODY]);
  });

  it('composes with the orientation the JPEG already has', async () => {
    const file = await turnedPicture(jpeg(orientationSegment(6)), 'flip', 'p', never);
    expect(jpegOrientation(await bytesOf(file!))).toBe(5);
    expect(file!.name).toBe('p.jpg');
  });

  it('redraws anything else as a PNG', async () => {
    const draw = vi.fn<TurnCanvas>(
      async () => new Blob([new Uint8Array(10)], { type: 'image/png' }),
    );
    const file = await turnedPicture(PNG, 'left', 'shot.webp', draw);
    expect(draw).toHaveBeenCalledWith(PNG, 'left', 'image/png');
    expect(file!.type).toBe('image/png');
    expect(file!.name).toBe('shot.png');
  });

  it('a broken JPEG header is redrawn too', async () => {
    const broken = new Blob([new Uint8Array([...SOI, 0x00, 0x01])]);
    const draw = vi.fn<TurnCanvas>(
      async () => new Blob([new Uint8Array(4)], { type: 'image/png' }),
    );
    expect((await turnedPicture(broken, 'flip', '', draw))!.name).toBe('image.png');
  });

  it('writes one JPEG when the PNG would pass the upload limit', async () => {
    const big = { size: MAX_IMAGE_BYTES + 1 } as Blob;
    const draw = vi.fn<TurnCanvas>(async (_p, _t, type) =>
      type === 'image/png' ? big : new Blob([new Uint8Array(4)], { type: 'image/jpeg' }),
    );
    const file = await turnedPicture(PNG, 'right', 'scan.png', draw);
    expect(draw).toHaveBeenLastCalledWith(PNG, 'right', 'image/jpeg', TURN_JPEG_QUALITY);
    expect(file!.type).toBe('image/jpeg');
    expect(file!.name).toBe('scan.jpg');
  });

  it('is null when it cannot be drawn', async () => {
    expect(await turnedPicture(PNG, 'right', 'x.png', async () => null)).toBeNull();
  });

  describe('drawn by the browser', () => {
    function stubCanvas(opts: { decode?: boolean; offscreen?: boolean; ctx?: boolean } = {}) {
      const { decode = true, offscreen = true, ctx = true } = opts;
      const close = vi.fn();
      const calls: unknown[][] = [];
      vi.stubGlobal(
        'createImageBitmap',
        vi.fn(async () => {
          if (!decode) throw new Error('no');
          return { width: 4, height: 3, close };
        }),
      );
      const context = {
        setTransform: (...a: unknown[]) => calls.push(['setTransform', ...a]),
        drawImage: (...a: unknown[]) => calls.push(['drawImage', ...a.slice(1)]),
      };
      if (offscreen)
        vi.stubGlobal(
          'OffscreenCanvas',
          class {
            width: number;
            height: number;
            constructor(width: number, height: number) {
              this.width = width;
              this.height = height;
              calls.push(['canvas', width, height]);
            }
            getContext = () => (ctx ? context : null);
            convertToBlob = async ({ type }: { type: string }) =>
              new Blob([new Uint8Array(4)], { type });
          },
        );
      else {
        vi.stubGlobal('OffscreenCanvas', undefined);
        const real = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
          if (tag !== 'canvas') return real(tag);
          const el = real('canvas');
          Object.assign(el, {
            getContext: () => (ctx ? context : null),
            toBlob: (done: (b: Blob | null) => void, type: string) =>
              done(new Blob([new Uint8Array(4)], { type })),
          });
          return el;
        });
      }
      return { calls, close };
    }

    it('draws the decoded picture through the turn on a canvas of the turned size', async () => {
      const { calls, close } = stubCanvas();
      const file = await turnedPicture(PNG, 'right', 'a.png');
      expect(file!.type).toBe('image/png');
      expect(calls).toEqual([
        ['canvas', 3, 4],
        ['setTransform', 0, 1, -1, 0, 3, 0],
        ['drawImage', 0, 0],
      ]);
      expect(close).toHaveBeenCalled();
    });

    it('falls back to a page canvas without OffscreenCanvas', async () => {
      const { calls } = stubCanvas({ offscreen: false });
      const file = await turnedPicture(PNG, 'flip', 'a.png');
      expect(file!.type).toBe('image/png');
      expect(calls[0]).toEqual(['setTransform', -1, 0, 0, 1, 4, 0]);
    });

    it('is null when it does not decode or has no 2D context', async () => {
      stubCanvas({ decode: false });
      expect(await turnedPicture(PNG, 'left', 'a.png')).toBeNull();
      stubCanvas({ ctx: false });
      expect(await turnedPicture(PNG, 'left', 'a.png')).toBeNull();
      stubCanvas({ ctx: false, offscreen: false });
      expect(await turnedPicture(PNG, 'left', 'a.png')).toBeNull();
    });
  });
});
