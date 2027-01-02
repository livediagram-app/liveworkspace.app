// @vitest-environment jsdom

// An embedded file's picture (live-embeds.md "The snapshot picture"): the file's preview with the reader's own token,
// drawn at most LIVE_POSTER_MAX_EDGE on its longer side for the page, and as a coarse picture for the host to keep.
import { COARSE_PICTURE, SHARP_PICTURE } from '@liveworkspace/model-core/testing/pictures';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LIVE_POSTER_MAX_CHARS } from '@liveworkspace/element-model/live-item';
import { configureWorkbench, WORKBENCH_DEFAULTS } from '../../bindings';
import { testBindings } from '../../lib/testing/bindings';
import {
  addLivePictures,
  appearanceNow,
  captureLivePicture,
  coarsePictureOf,
  embeddedFileIds,
  encodePoster,
  forgetLivePictures,
  heldLivePicture,
  livePictureOf,
  posterSize,
  type LivePicture,
} from './live-poster';

const ORIGIN = 'https://www.livediagram.app';
let fetched: { url: string; auth: string | null; cache?: RequestCache | undefined }[];
let image: { width: number; height: number; fails?: boolean };
let encoded: string[];
let drawn: number[][];
let coarse: string;

class FakeImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 0;
  naturalHeight = 0;
  set src(_: string) {
    queueMicrotask(() => {
      if (image.fails) return this.onerror?.();
      this.naturalWidth = image.width;
      this.naturalHeight = image.height;
      this.onload?.();
    });
  }
}

beforeEach(() => {
  fetched = [];
  image = { width: 1600, height: 900 };
  encoded = ['data:image/webp;base64,AAAA'];
  drawn = [];
  coarse = COARSE_PICTURE;
  configureWorkbench(
    testBindings({
      api: { ...WORKBENCH_DEFAULTS.api, currentBearer: () => Promise.resolve('at-ada') },
    }),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: URL, init: RequestInit) => {
      fetched.push({
        url: String(url),
        auth: new Headers(init.headers).get('Authorization'),
        cache: init.cache,
      });
      return new Response('<svg/>', { status: 200 });
    }),
  );
  vi.stubGlobal('Image', FakeImage);
  URL.createObjectURL = () => 'blob:1';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = function () {
    return {
      drawImage: (_img: unknown, ...rest: number[]) => void drawn.push(rest),
    } as unknown as CanvasRenderingContext2D;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.toDataURL = (type?: string) =>
    type === 'image/png' ? coarse : (encoded.shift() ?? 'data:image/png;base64,');
  forgetLivePictures();
});

afterEach(() => {
  configureWorkbench(WORKBENCH_DEFAULTS);
  vi.unstubAllGlobals();
});

describe('the poster size', () => {
  it('fits the longer side to the cap and never enlarges', () => {
    expect(posterSize(1600, 900)).toEqual({ width: 480, height: 270 });
    expect(posterSize(300, 1200)).toEqual({ width: 120, height: 480 });
    expect(posterSize(200, 100)).toEqual({ width: 200, height: 100 });
    expect(posterSize(0, 0)).toEqual({ width: 1, height: 1 });
  });
});

describe('the poster encoding', () => {
  it('keeps the first raster encoding under the cap, else nothing', () => {
    const canvas = document.createElement('canvas');
    encoded = [
      `data:image/webp;base64,${'A'.repeat(LIVE_POSTER_MAX_CHARS)}`,
      'data:image/webp;base64,BB',
    ];
    expect(encodePoster(canvas)).toBe('data:image/webp;base64,BB');
    encoded = [
      'data:image/png;base64,',
      'data:image/png;base64,',
      'data:image/png;base64,',
      'data:image/png;base64,',
    ];
    expect(encodePoster(canvas)).toBeNull();
  });
});

describe('capturing a poster', () => {
  it("draws the item's preview with the reader's token, in their appearance, never from the browser's copy", async () => {
    expect(await captureLivePicture('p 1', 'dark', ORIGIN)).toEqual({
      picture: 'data:image/webp;base64,AAAA',
      coarse: COARSE_PICTURE,
    });
    expect(fetched).toEqual([
      {
        // Named for its reader (previews.md), so the copy it leaves is never another account's.
        url: expect.stringMatching(
          /\/api\/previews\/items\/p%201\?appearance=dark&for=[0-9a-f]{16}$/,
        ),
        auth: 'Bearer at-ada',
        cache: 'no-cache',
      },
    ]);
    // The page's own, then the one the host may keep.
    expect(drawn).toEqual([
      [0, 0, 480, 270],
      [0, 0, 16, 9],
    ]);
  });

  it('is nothing with no one to ask as, no preview, an empty one, or one that will not draw', async () => {
    configureWorkbench(testBindings());
    expect(await captureLivePicture('p1', 'light', ORIGIN)).toBeNull();
    configureWorkbench(
      testBindings({
        api: { ...WORKBENCH_DEFAULTS.api, currentBearer: () => Promise.resolve('at') },
      }),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 404 })),
    );
    expect(await captureLivePicture('p1', 'light', ORIGIN)).toBeNull();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    expect(await captureLivePicture('p1', 'light', ORIGIN)).toBeNull();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 200 })),
    );
    expect(await captureLivePicture('p1', 'light', ORIGIN)).toBeNull();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<svg/>', { status: 200 })),
    );
    image = { width: 10, height: 10, fails: true };
    expect(await captureLivePicture('p1', 'light', ORIGIN)).toBeNull();
    image = { width: 0, height: 10 };
    expect(await captureLivePicture('p1', 'light', ORIGIN)).toBeNull();
    image = { width: 10, height: 10 };
    HTMLCanvasElement.prototype.getContext = (() =>
      null) as typeof HTMLCanvasElement.prototype.getContext;
    expect(await captureLivePicture('p1', 'light', ORIGIN)).toBeNull();
  });

  it("defaults to this page's origin", async () => {
    await captureLivePicture('p1', 'light');
    expect(fetched[0]!.url).toMatch(
      new RegExp(
        `^${window.location.origin}/api/previews/items/p1\\?appearance=light&for=[0-9a-f]{16}$`,
      ),
    );
  });
});

const pictureOf = (name: string): LivePicture => ({
  picture: `data:image/webp;base64,${name}`,
  coarse: COARSE_PICTURE,
});

describe('a file’s picture in a page', () => {
  it('is drawn in the page’s own appearance', () => {
    expect(appearanceNow()).toBe('light');
    document.documentElement.classList.add('dark');
    expect(appearanceNow()).toBe('dark');
    document.documentElement.classList.remove('dark');
  });

  it('has no coarse picture where this browser cannot draw one the host may keep', async () => {
    coarse = SHARP_PICTURE;
    const got = await captureLivePicture('p1', 'light', ORIGIN);
    expect(got).toEqual({ picture: 'data:image/webp;base64,AAAA', coarse: null });
  });

  it('is read once per page load and appearance, shared by every embed of it', async () => {
    const capture = vi.fn(async (id: string, a: 'light' | 'dark') => pictureOf(`${id}${a}`));
    expect(heldLivePicture('d1', 'light')).toBeUndefined();
    const [a, b] = await Promise.all([
      livePictureOf('d1', 'light', { capture }),
      livePictureOf('d1', 'light', { capture }),
    ]);
    expect(a).toBe(b);
    expect(heldLivePicture('d1', 'light')).toBe(a!.picture);
    await livePictureOf('d1', 'dark', { capture });
    expect(capture).toHaveBeenCalledTimes(2);
  });

  it('is asked again once a minute has passed since it failed', async () => {
    vi.useFakeTimers();
    try {
      const capture = vi
        .fn<() => Promise<LivePicture | null>>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValue(pictureOf('x'));
      expect(await livePictureOf('d3', 'light', { capture })).toBeNull();
      vi.advanceTimersByTime(59_000);
      expect(await livePictureOf('d3', 'light', { capture })).toBeNull();
      expect(capture).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(1_000);
      expect(await livePictureOf('d3', 'light', { capture })).toEqual(pictureOf('x'));
      await livePictureOf('d3', 'light', { capture });
      expect(capture).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('is read anew when the file is chosen, and only its coarse one is handed on', async () => {
    encoded = ['data:image/webp;base64,AAAA', 'data:image/webp;base64,BBBB'];
    await livePictureOf('d4', 'light');
    expect(await coarsePictureOf('d4', 'light')).toBe(COARSE_PICTURE);
    expect(fetched).toHaveLength(2);
    expect(heldLivePicture('d4', 'light')).toBe('data:image/webp;base64,BBBB');
  });
});

describe('the pictures an export draws with', () => {
  const embed = (itemId: string) => ({
    type: 'video',
    liveItem: { app: 'liveplanner', itemId },
  });
  const elements = [embed('p1'), embed('p1'), { type: 'shape' }, { type: 'video' }, embed('p2')];

  it('are each embedded file’s, once, as this reader may see it', async () => {
    expect(embeddedFileIds(elements)).toEqual(['p1', 'p2']);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: URL) =>
        String(url).includes('/p2?')
          ? new Response(null, { status: 404 })
          : new Response('<svg/>', { status: 200 }),
      ),
    );
    const map = new Map<string, { href: string; image?: string }>();
    await addLivePictures(map, elements, async (src) => `decoded ${src}`);
    expect([...map]).toEqual([
      [
        'live:p1',
        { href: 'data:image/webp;base64,AAAA', image: 'decoded data:image/webp;base64,AAAA' },
      ],
    ]);
  });

  it('leave out one that will not decode', async () => {
    const map = new Map<string, { href: string; image?: string }>();
    await addLivePictures(map, [embed('p1')], () => Promise.reject(new Error('no')));
    expect(map.size).toBe(0);
  });
});
