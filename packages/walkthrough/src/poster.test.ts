// @vitest-environment jsdom
// The poster frame (liveworkspace/docs/specs/006-media/walkthroughs.md "Poster frames"): its size, its drawing and
// encoding, and the grab from the shared tab, each giving up quietly rather than failing the recording.
import { WALKTHROUGH_POSTER_MAX_BYTES } from '@liveworkspace/media/walkthrough';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawPoster, grabPoster, POSTER_QUALITY, posterSize } from './poster';

describe('posterSize', () => {
  it('keeps the frame’s proportions at most 640 on its longer side, and never enlarges one', () => {
    expect(posterSize(1920, 1080)).toEqual({ width: 640, height: 360 });
    expect(posterSize(1080, 1920)).toEqual({ width: 360, height: 640 });
    expect(posterSize(320, 200)).toEqual({ width: 320, height: 200 });
    expect(posterSize(100_000, 1)).toEqual({ width: 640, height: 1 });
    expect(posterSize(0, 100)).toBeNull();
    expect(posterSize(Number.NaN, 100)).toBeNull();
  });
});

// A canvas whose context draws nothing and whose toBlob answers what the test says.
function stubCanvas(blob: Blob | null | 'throw', context = true) {
  const drawImage = vi.fn();
  const toBlob = vi.fn((done: (b: Blob | null) => void, type: string, quality: number) => {
    void type;
    void quality;
    if (blob === 'throw') throw new Error('tainted');
    done(blob);
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => (context ? { drawImage } : null) as never,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(toBlob as never);
  return { drawImage, toBlob };
}

const jpeg = (size = 10) => new Blob([new Uint8Array(size)], { type: 'image/jpeg' });

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('drawPoster', () => {
  it('draws the frame at the poster’s size and keeps it as a JPEG', async () => {
    const { drawImage, toBlob } = stubCanvas(jpeg());
    const source = document.createElement('video');
    const blob = await drawPoster(source, 1280, 720);
    expect(blob?.type).toBe('image/jpeg');
    expect(drawImage).toHaveBeenCalledWith(source, 0, 0, 640, 360);
    expect(toBlob.mock.calls[0]!.slice(1)).toEqual(['image/jpeg', POSTER_QUALITY]);
  });

  it('keeps nothing it can’t draw, encode or send', async () => {
    const source = document.createElement('video');
    expect(await drawPoster(source, 0, 0)).toBeNull();
    stubCanvas(jpeg(), false);
    expect(await drawPoster(source, 10, 10)).toBeNull();
    stubCanvas(null);
    expect(await drawPoster(source, 10, 10)).toBeNull();
    stubCanvas(new Blob([new Uint8Array(4)], { type: 'image/png' }));
    expect(await drawPoster(source, 10, 10)).toBeNull();
    stubCanvas(jpeg(WALKTHROUGH_POSTER_MAX_BYTES + 1));
    expect(await drawPoster(source, 10, 10)).toBeNull();
    stubCanvas('throw');
    expect(await drawPoster(source, 10, 10)).toBeNull();
  });
});

describe('grabPoster', () => {
  // A stream of one video track, as getDisplayMedia hands it.
  const display = (readyState: MediaStreamTrackState = 'live') => {
    const track = { kind: 'video', readyState } as MediaStreamTrack;
    return { getVideoTracks: () => [track] } as unknown as MediaStream;
  };
  beforeEach(() => {
    vi.stubGlobal(
      'MediaStream',
      class {
        tracks: MediaStreamTrack[];
        constructor(tracks: MediaStreamTrack[]) {
          this.tracks = tracks;
        }
      },
    );
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
    HTMLMediaElement.prototype.pause = vi.fn();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('draws the tab’s first frame once it is there, and lets the element go', async () => {
    stubCanvas(jpeg());
    const created: HTMLVideoElement[] = [];
    const make = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      const node = make(tag);
      if (tag === 'video') {
        created.push(node as HTMLVideoElement);
        Object.defineProperty(node, 'videoWidth', { value: 1920 });
        Object.defineProperty(node, 'videoHeight', { value: 1080 });
        queueMicrotask(() => node.dispatchEvent(new Event('loadeddata')));
      }
      return node;
    }) as typeof document.createElement);
    const blob = await grabPoster(display());
    expect(blob?.type).toBe('image/jpeg');
    expect(created[0]!.muted).toBe(true);
    expect(created[0]!.srcObject).toBeNull();
  });

  it('takes a frame already there without waiting, whether or not the element will play', async () => {
    stubCanvas(jpeg());
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.reject(new Error('autoplay')));
    const make = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      const node = make(tag);
      if (tag === 'video') {
        Object.defineProperty(node, 'readyState', { value: 4 });
        Object.defineProperty(node, 'videoWidth', { value: 64 });
        Object.defineProperty(node, 'videoHeight', { value: 36 });
      }
      return node;
    }) as typeof document.createElement);
    expect((await grabPoster(display()))?.type).toBe('image/jpeg');
  });

  it('gives up on no track, an ended one, an error, or a frame that never comes', async () => {
    expect(await grabPoster({ getVideoTracks: () => [] } as unknown as MediaStream)).toBeNull();
    expect(await grabPoster(display('ended'))).toBeNull();
    const make = document.createElement.bind(document);
    let fire: 'error' | null = 'error';
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      const node = make(tag);
      if (tag === 'video' && fire) queueMicrotask(() => node.dispatchEvent(new Event(fire!)));
      return node;
    }) as typeof document.createElement);
    expect(await grabPoster(display())).toBeNull();
    fire = null;
    vi.useFakeTimers();
    const waiting = grabPoster(display(), 3000);
    await vi.advanceTimersByTimeAsync(3000);
    expect(await waiting).toBeNull();
  });

  it('gives up quietly when the stream can’t be played', async () => {
    vi.stubGlobal(
      'MediaStream',
      class {
        constructor() {
          throw new Error('not a track');
        }
      },
    );
    expect(await grabPoster(display())).toBeNull();
  });
});
