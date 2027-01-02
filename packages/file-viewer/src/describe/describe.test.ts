import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FILE_THUMB_BYTES_MAX } from '@liveworkspace/files';
import { DESCRIBE_MS, describeFile } from './index';
import { thumbOf, thumbSize } from './thumb';

// liveworkspace/docs/specs/006-media/file-viewer.md "Describing a file". jsdom decodes nothing, so what the browser would
// have read of a file is said here; the real thing is checked in a browser.

const openPdf = vi.hoisted(() => vi.fn());
vi.mock('../pdf/pdfjs', () => ({ openPdf }));

const bytes = (...b: number[]) => new Uint8Array([...b, ...Array<number>(40).fill(0)]);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const PDF = new TextEncoder().encode('%PDF-1.7\n');
const WEBM = bytes(0x1a, 0x45, 0xdf, 0xa3, ...new TextEncoder().encode('webm'));
const MP3 = new TextEncoder().encode('ID3 and the rest');
const fileOf = (content: Uint8Array<ArrayBuffer>, name: string) => new File([content], name);
const NOTHING = { meta: {}, thumb: null };

let encoded: (type: string, quality: number, canvas: HTMLCanvasElement) => Blob | null;
const webp = (size = 10) => new Blob([new Uint8Array(size)], { type: 'image/webp' });
beforeEach(() => {
  encoded = () => webp();
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
    fillRect: vi.fn(),
  } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    done,
    type,
    quality,
  ) {
    done(encoded(type!, quality as number, this));
  });
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  openPdf.mockReset();
});

// An <img> that loads, or fails, as the browser would read it.
const image = (width: number, height: number, event = 'load') => {
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(width);
  vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(height);
  vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function (
    this: HTMLImageElement,
  ) {
    queueMicrotask(() => this.dispatchEvent(new Event(event)));
  });
};

describe('an image', () => {
  it('is measured, and decoded straight to its thumbnail’s size, as it was held', async () => {
    image(4032, 3024);
    const bitmap = vi.fn(async () => ({ close: vi.fn() }));
    vi.stubGlobal('createImageBitmap', bitmap);
    const { meta, thumb } = await describeFile(fileOf(PNG, 'a.png'));
    expect(meta).toEqual({ width: 4032, height: 3024 });
    expect(thumb!.type).toBe('image/webp');
    expect(bitmap).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        resizeWidth: 960,
        resizeHeight: 720,
        imageOrientation: 'from-image',
      }),
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
  });

  it('is drawn from the page’s own image where the browser can’t decode it small', async () => {
    image(300, 200);
    vi.stubGlobal('createImageBitmap', undefined);
    expect((await describeFile(fileOf(PNG, 'a.png'))).thumb).toBeTruthy();
    vi.stubGlobal('createImageBitmap', async () => {
      throw new TypeError('no such option');
    });
    expect((await describeFile(fileOf(PNG, 'a.png'))).thumb).toBeTruthy();
  });

  it('too large to decode is measured alone', async () => {
    image(30_000, 30_000);
    expect(await describeFile(fileOf(PNG, 'a.png'))).toEqual({
      meta: { width: 30_000, height: 30_000 },
      thumb: null,
    });
  });

  it('that can’t be read has nothing', async () => {
    image(0, 0, 'error');
    expect(await describeFile(fileOf(PNG, 'a.png'))).toEqual(NOTHING);
    image(0, 0);
    expect(await describeFile(fileOf(PNG, 'a.png'))).toEqual(NOTHING);
  });
});

describe('a thumbnail', () => {
  const canvas = document.createElement('canvas');
  it('is no longer than 960 px, and never larger than what it shows', () => {
    expect(thumbSize({ width: 4000, height: 1000 })).toEqual({ width: 960, height: 240 });
    expect(thumbSize({ width: 10, height: 20 })).toEqual({ width: 10, height: 20 });
    expect(thumbSize({ width: 100_000, height: 1 })).toEqual({ width: 960, height: 1 });
  });

  it('is a JPEG where the browser writes no WebP', async () => {
    encoded = (type) => new Blob(['x'], { type: type === 'image/webp' ? 'image/png' : type });
    expect((await thumbOf(canvas, { width: 9, height: 9 }))!.type).toBe('image/jpeg');
  });

  it('is made worse, then smaller, until it is small enough, or not at all', async () => {
    const tried: [number, number][] = [];
    encoded = (_, quality, at) => {
      tried.push([quality, at.width]);
      return webp(at.width < 900 ? 10 : FILE_THUMB_BYTES_MAX + 1);
    };
    expect((await thumbOf(canvas, { width: 960, height: 960 }))!.size).toBe(10);
    expect(tried).toEqual([
      [0.82, 960],
      [0.6, 960],
      [0.6, 480],
    ]);
    encoded = () => webp(FILE_THUMB_BYTES_MAX + 1);
    expect(await thumbOf(canvas, { width: 960, height: 960 })).toBeNull();
    encoded = () => null;
    expect(await thumbOf(canvas, { width: 960, height: 960 })).toBeNull();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(await thumbOf(canvas, { width: 960, height: 960 })).toBeNull();
  });
});

describe('a PDF', () => {
  const page = { size: { width: 595, height: 842 }, draw: vi.fn(async () => undefined) };
  it('has its pages, and its first for a thumbnail', async () => {
    const destroy = vi.fn();
    openPdf.mockResolvedValue({ pages: 14, page: async () => page, destroy });
    const { meta, thumb } = await describeFile(fileOf(PDF, 'a.pdf'));
    expect(meta).toEqual({ pages: 14 });
    expect(thumb).toBeTruthy();
    expect(page.draw).toHaveBeenCalledWith(expect.anything(), 960 / 842, expect.anything());
    expect(destroy).toHaveBeenCalled();
  });

  it('keeps its pages when the first can’t be drawn, and has nothing with a password', async () => {
    page.draw.mockRejectedValueOnce(new Error('no'));
    openPdf.mockResolvedValue({ pages: 2, page: async () => page, destroy: vi.fn() });
    expect(await describeFile(fileOf(PDF, 'a.pdf'))).toEqual({ meta: { pages: 2 }, thumb: null });
    openPdf.mockRejectedValue(new Error('locked'));
    expect(await describeFile(fileOf(PDF, 'a.pdf'))).toEqual(NOTHING);
  });
});

describe('a video and a sound', () => {
  // The browser's player: it has read the header once it has an address, and is there once sent somewhere.
  const player = (durations: number[], size: [number, number]) => {
    const at: number[] = [];
    let n = 0;
    const proto = HTMLMediaElement.prototype;
    vi.spyOn(proto, 'duration', 'get').mockImplementation(
      () => durations[Math.min(n, durations.length - 1)]!,
    );
    vi.spyOn(proto, 'readyState', 'get').mockReturnValue(4);
    vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(size[0]);
    vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(size[1]);
    vi.spyOn(proto, 'src', 'set').mockImplementation(function (this: HTMLMediaElement) {
      queueMicrotask(() => this.dispatchEvent(new Event('loadedmetadata')));
    });
    vi.spyOn(proto, 'currentTime', 'set').mockImplementation(function (
      this: HTMLMediaElement,
      to: number,
    ) {
      at.push(to);
      queueMicrotask(() => {
        n += 1;
        this.dispatchEvent(new Event('durationchange'));
        this.dispatchEvent(new Event('seeked'));
      });
    });
    return at;
  };

  it('has its size, its length and a frame a second in', async () => {
    const at = player([102], [1280, 720]);
    const { meta, thumb } = await describeFile(fileOf(WEBM, 'a.webm'));
    expect(meta).toEqual({ width: 1280, height: 720, durationMs: 102_000 });
    expect(thumb).toBeTruthy();
    expect(at).toEqual([1]);
  });

  it('finds the end of a recording that doesn’t know its own', async () => {
    const at = player([Infinity, 1], [640, 360]);
    const { meta } = await describeFile(fileOf(WEBM, 'a.webm'));
    expect(meta.durationMs).toBe(1_000);
    expect(at[1]).toBe(0.5);
  });

  it('has its length alone when it is a sound', async () => {
    player([726.4], [0, 0]);
    expect(await describeFile(fileOf(MP3, 'a.mp3'))).toEqual({
      meta: { durationMs: 726_400 },
      thumb: null,
    });
  });
});

describe('any file', () => {
  it('with no picture of its own has nothing, and none is believed by its name', async () => {
    const html = new TextEncoder().encode('<script>alert(1)</script>');
    expect(await describeFile(fileOf(html, 'photo.png'))).toEqual(NOTHING);
    expect(await describeFile(fileOf(html, 'a.html'))).toEqual(NOTHING);
    expect(await describeFile(new File([], 'empty'))).toEqual(NOTHING);
  });

  it('never waits past its limit, or past being stopped, and never throws', async () => {
    openPdf.mockReturnValue(new Promise(() => {}));
    const stop = new AbortController();
    const stopped = describeFile(fileOf(PDF, 'a.pdf'), stop.signal);
    stop.abort();
    expect(await stopped).toEqual(NOTHING);
    expect(await describeFile(fileOf(PDF, 'a.pdf'), stop.signal)).toEqual(NOTHING);
    vi.useFakeTimers();
    const late = describeFile(fileOf(PDF, 'a.pdf'));
    await vi.advanceTimersByTimeAsync(DESCRIBE_MS);
    expect(await late).toEqual(NOTHING);
    const broken = {
      name: 'x',
      size: 1,
      slice: () => ({ arrayBuffer: () => Promise.reject(new Error('gone')) }),
    };
    expect(await describeFile(broken as unknown as File)).toEqual(NOTHING);
  });
});
