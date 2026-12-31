import { describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { fixture, pixelsOf, quartersOf } from '../testing/pictures';
import { nodeWebp } from '../testing/node-tools';
import { shrinkPicture, SHRINK_WEBP_MAX_PIXELS } from './index';
import { shrinkGif } from './gif';
import { shrinkJpeg } from './jpeg';
import { shrinkPng } from './png';

// Any picture, drawn small (liveworkspace/docs/specs/021-mcp/mcp.md "Contact sheets").

const CELL = { width: 320, height: 220 };
const shrunk = async (name: string, to = CELL) => {
  const got = await shrinkPicture(fixture(name), to, nodeWebp);
  if (!got.ok) throw new Error(`${name}: ${got.reason}`);
  return { ...got.picture, rgba: await pixelsOf(got.picture.png) };
};
const ALL = ['red', 'green', 'blue', 'white'];
const CLEAR = ['red', 'green', 'blue', 'clear'];

describe('a picture drawn small', () => {
  it.each(['large.png', 'large.jpg', 'large.webp', 'large.gif'])(
    'draws %s, 2160 x 2700, between one and two times its cell',
    async (name) => {
      const { width, height, rgba } = await shrunk(name);
      expect(height).toBeGreaterThanOrEqual(220);
      expect(height).toBeLessThan(440);
      expect(width / height).toBeCloseTo(0.8, 1);
      expect(quartersOf(rgba)).toEqual(ALL);
    },
  );

  it.each([
    ['progressive.jpg', ALL],
    ['colour-444.jpg', ALL],
    ['restarts.jpg', ALL],
    ['cmyk.jpg', ALL],
    ['moving.gif', ALL],
    ['moving.webp', ALL],
    ['clear.png', CLEAR],
    ['clear.webp', CLEAR],
    ['palette.png', CLEAR],
    ['interlaced.png', CLEAR],
    ['interlaced.gif', CLEAR],
    ['grey.png', ['grey', 'grey', 'grey', 'white']],
    ['deep.png', ['grey', 'grey', 'grey', 'white']],
    ['grey.jpg', ['grey', 'grey', 'grey', 'white']],
  ])('draws %s as it is seen', async (name, quarters) => {
    expect(quartersOf((await shrunk(name)).rgba)).toEqual(quarters);
  });

  it('stands a phone’s photo up', async () => {
    const { width, height, rgba } = await shrunk('turned.jpg');
    expect(width).toBeLessThan(height);
    // A quarter turn clockwise: what was bottom left is top left.
    expect(quartersOf(rgba)).toEqual(['blue', 'red', 'white', 'green']);
  });

  it('never enlarges one', async () => {
    expect(await shrunk('bits.png')).toMatchObject({ width: 33, height: 17 });
  });

  it.each([1, 2, 4, 8])('reads a JPEG at any scale (one in %i)', async (part) => {
    const to = { width: 640 / part, height: 400 / part };
    for (const name of ['progressive.jpg', 'colour-444.jpg'])
      expect(quartersOf((await shrunk(name, to)).rgba)).toEqual(ALL);
  });
});

describe('an orientation, each of the eight', () => {
  it.each([
    [1, 'red', 'green', 'blue', 'white'],
    [2, 'green', 'red', 'white', 'blue'],
    [3, 'white', 'blue', 'green', 'red'],
    [4, 'blue', 'white', 'red', 'green'],
    [5, 'red', 'blue', 'green', 'white'],
    [6, 'blue', 'red', 'white', 'green'],
    [7, 'white', 'green', 'blue', 'red'],
    [8, 'green', 'white', 'red', 'blue'],
  ])('turns %i as a browser does', (orientation, ...quarters) => {
    expect(quartersOf(shrinkJpeg(fixture('progressive.jpg'), CELL, orientation)!)).toEqual(
      quarters,
    );
  });
});

describe('a file that is not whole', () => {
  it('draws what there is of one cut short', async () => {
    for (const name of ['large.png', 'large.jpg', 'large.gif', 'progressive.jpg']) {
      const bytes = fixture(name);
      const got = await shrinkPicture(bytes.subarray(0, bytes.length * 0.7), CELL, nodeWebp);
      expect(got.ok, name).toBe(true);
      if (got.ok)
        expect(quartersOf(await pixelsOf(got.picture.png)).slice(0, 2), name).toEqual(
          ALL.slice(0, 2),
        );
    }
  });

  it('says so when nothing of it can be drawn', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const unreadable = { ok: false, reason: 'unreadable' };
    const text = new TextEncoder().encode('not a picture at all');
    expect(await shrinkPicture(text, CELL, nodeWebp)).toEqual(unreadable);
    const webp = fixture('large.webp').slice(0, 4000);
    expect(await shrinkPicture(webp, CELL, nodeWebp)).toEqual(unreadable);
    const failing = () => Promise.reject(new Error('no memory'));
    expect(await shrinkPicture(fixture('clear.webp'), CELL, failing)).toEqual(unreadable);
    for (const name of ['large.png', 'large.jpg', 'large.gif'])
      expect(await shrinkPicture(fixture(name).subarray(0, 60), CELL, nodeWebp), name).toEqual(
        unreadable,
      );
  });

  // Bytes of a file's first 700, every third, changed in turn: whatever it makes of it, it answers. One test a
  // file, since coverage makes each several times slower.
  it.each([
    ['restarts.jpg', (b: Uint8Array) => shrinkJpeg(b, CELL, 1)],
    ['large.webp', (b: Uint8Array) => nodeWebp(b, { width: 2160, height: 2700 }, CELL)],
    ['grey.jpg', (b: Uint8Array) => shrinkJpeg(b, CELL, 1)],
    ['progressive.jpg', (b: Uint8Array) => shrinkJpeg(b, CELL, 6)],
    ['interlaced.gif', (b: Uint8Array) => shrinkGif(b, CELL)],
    ['interlaced.png', (b: Uint8Array) => shrinkPng(b, CELL, 1)],
  ] as const)(
    'never throws or runs on, whatever a byte of %s is changed to',
    async (name, draw) => {
      const good = fixture(name);
      for (let at = 2; at < Math.min(good.length, 700); at += 3) {
        const bad = good.slice();
        bad[at] = (bad[at]! + 1 + (at % 251)) & 0xff;
        const drawn = await draw(bad);
        if (drawn) expect(drawn.data.length).toBe(drawn.width * drawn.height * 4);
      }
    },
    30_000,
  );
});

describe('limits', () => {
  // A PNG's header alone says how large it is.
  const claiming = (width: number, height: number) => {
    const png = fixture('clear.png');
    new DataView(png.buffer).setUint32(16, width);
    new DataView(png.buffer).setUint32(20, height);
    return png;
  };

  it('leaves out a picture past the pixels it may decode, before decoding any', async () => {
    const tooMany = { ok: false, reason: 'too_many_pixels' };
    expect(await shrinkPicture(claiming(60_000, 60_000), CELL, nodeWebp)).toEqual(tooMany);
    expect(await shrinkPicture(fixture('large.jpg'), CELL, nodeWebp, 1000)).toEqual(tooMany);
    // The WebP decoder holds a picture whole, so its limit is its own. The size less one, in 14 bits each.
    const webp = fixture('large.webp');
    const side = Math.ceil(Math.sqrt(SHRINK_WEBP_MAX_PIXELS)) + 10;
    new DataView(webp.buffer).setUint16(26, side, true);
    new DataView(webp.buffer).setUint16(28, side, true);
    expect(await shrinkPicture(webp, CELL, nodeWebp)).toEqual(tooMany);
  });

  it('draws a large picture of each type in time', async () => {
    for (const name of ['large.png', 'large.jpg', 'large.webp', 'large.gif']) {
      const bytes = fixture(name);
      const ms = await cpuMsOfAsync(() => shrinkPicture(bytes, CELL, nodeWebp));
      expect(ms, name).toBeLessThan(cpuBudgetMs(1500));
    }
  });
});
