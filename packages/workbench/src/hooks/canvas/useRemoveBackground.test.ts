// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cutOutPicture,
  removeBackgroundOf,
  restoreOriginalOf,
  cutoutName,
  useRemoveBackground,
} from './useRemoveBackground';
import {
  removeBackgroundRun,
  setRemoveBackgroundRun,
  dismissRemoveBackground,
} from '../../lib/remove-background/remove-background-store';
import { CutoutError } from '../../lib/remove-background/run-cutout';

// liveworkspace/docs/specs/011-workbench/remove-background.md: Remove Background swaps in a gallery cut-out that
// remembers the original, as one undoable picture change; Restore Original swaps back; every way it can end is said
// on the bar. The editor's own parts (its gallery read and upload, its telemetry) come in as deps.

type Element = {
  id: string;
  type: string;
  imageId?: string | null;
  originalImageId?: string;
  alt?: string;
  naturalWidth?: number;
  naturalHeight?: number;
};

class ImageUploadError extends Error {}
const readPicture = vi.fn();
const uploadCutout = vi.fn();
const track = vi.fn();

const picture = (over: Partial<Element> = {}): Element => ({
  id: 'img',
  type: 'image',
  imageId: 'orig',
  alt: 'A red mug',
  ...over,
});

function setup(elements: Element[] = [picture()]) {
  let els = elements;
  const commitPicture = vi.fn((map: (e: Element[]) => Element[]) => {
    els = map(els);
  });
  const deps = {
    allowed: true,
    elements: () => els,
    commitPicture,
    readPicture,
    uploadCutout,
    uploadErrorMessage: (e: unknown) => (e instanceof ImageUploadError ? e.message : null),
    track,
  };
  return { deps, commitPicture, current: () => els, set: (next: Element[]) => (els = next) };
}

const png = new Blob(['png'], { type: 'image/png' });
const cutoutModule = (
  runCutout: (...args: unknown[]) => Promise<unknown> = async () => ({
    png,
    width: 10,
    height: 8,
    how: 'model',
  }),
) =>
  (async () => ({
    runCutout,
    readEstimateMs: () => 1500,
  })) as unknown as Parameters<typeof removeBackgroundOf>[2];

beforeEach(() => {
  readPicture.mockResolvedValue(new Blob(['orig']));
  uploadCutout.mockResolvedValue({ id: 'cut', width: 10, height: 8 });
});

afterEach(() => {
  vi.clearAllMocks();
  setRemoveBackgroundRun(null);
});

describe('removeBackgroundOf', () => {
  it('uploads the cut-out under its own name and swaps it in, remembering the original', async () => {
    const t = setup();
    await removeBackgroundOf('img', t.deps, cutoutModule());
    expect(readPicture).toHaveBeenCalledWith('orig');
    const file = uploadCutout.mock.calls[0]![0] as File;
    expect(file.name).toBe('A red mug (no background).png');
    expect(t.commitPicture).toHaveBeenCalledTimes(1);
    expect(t.current()[0]).toMatchObject({
      imageId: 'cut',
      originalImageId: 'orig',
      naturalWidth: 10,
      naturalHeight: 8,
    });
    expect(track).toHaveBeenCalledWith('ImageBackgroundRemoved');
    expect(removeBackgroundRun()).toBeNull();
  });

  it('reports each stage on the bar while it runs', async () => {
    const t = setup();
    const seen: string[] = [];
    await removeBackgroundOf(
      'img',
      t.deps,
      cutoutModule(async (_p, opts) => {
        const { onProgress } = opts as { onProgress: (p: { stage: string }) => void };
        onProgress({ stage: 'downloading' });
        seen.push((removeBackgroundRun() as { stage: string }).stage);
        onProgress({ stage: 'finding' });
        const run = removeBackgroundRun() as {
          stage: string;
          findingSince?: number;
          estimateMs: number;
        };
        seen.push(run.stage);
        expect(run.findingSince).toBeTypeOf('number');
        expect(run.estimateMs).toBe(1500);
        return { png, width: 1, height: 1, how: 'key' };
      }),
    );
    expect(seen).toEqual(['downloading', 'finding']);
  });

  it('reads an embedded picture without the gallery', async () => {
    const t = setup([picture({ imageId: 'data:image/png;base64,AAAA' })]);
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({ blob: async () => new Blob(['x']) } as Response);
    await removeBackgroundOf('img', t.deps, cutoutModule());
    expect(readPicture).not.toHaveBeenCalled();
    expect(t.current()[0]).toMatchObject({ originalImageId: 'data:image/png;base64,AAAA' });
    fetchSpy.mockRestore();
  });

  it("takes the cut-out's own size when the gallery doesn't say one", async () => {
    uploadCutout.mockResolvedValue({ id: 'cut' });
    const t = setup();
    await removeBackgroundOf('img', t.deps, cutoutModule());
    expect(t.current()[0]).toMatchObject({ imageId: 'cut', naturalWidth: 10, naturalHeight: 8 });
  });

  it('reads a picture whose read throws as unreadable, and a refusal with no sentence of its own', async () => {
    readPicture.mockRejectedValue(new Error('offline'));
    const t = setup();
    await removeBackgroundOf('img', t.deps, cutoutModule());
    expect((removeBackgroundRun() as { message: string }).message).toContain(
      "Couldn't read this picture",
    );
    setRemoveBackgroundRun(null);
    readPicture.mockResolvedValue(new Blob(['orig']));
    uploadCutout.mockRejectedValue(new ImageUploadError('full'));
    const { uploadErrorMessage: _drop, ...bare } = t.deps;
    void _drop;
    await removeBackgroundOf('img', bare, cutoutModule());
    expect((removeBackgroundRun() as { message: string }).message).toContain(
      "Couldn't remove the background",
    );
  });

  it('leaves the element as it is when the picture changed meanwhile, saying so', async () => {
    const t = setup();
    uploadCutout.mockImplementation(async () => {
      t.set([picture({ imageId: 'someone-elses' })]);
      return { id: 'cut', width: 1, height: 1 };
    });
    await removeBackgroundOf('img', t.deps, cutoutModule());
    expect(t.commitPicture).not.toHaveBeenCalled();
    expect(removeBackgroundRun()).toMatchObject({
      kind: 'ended',
      message: 'The picture changed, so it was left as it is.',
    });
  });

  it.each([
    [
      'an unreadable picture',
      () => readPicture.mockResolvedValue(null),
      "Couldn't read this picture",
    ],
    [
      'a failed cut-out',
      () => {},
      "Couldn't find a subject",
      async () => {
        throw new CutoutError('no-subject');
      },
    ],
    [
      'an unknown failure',
      () => {},
      "Couldn't remove the background",
      async () => {
        throw new Error('boom');
      },
    ],
    [
      'a refused upload',
      () => uploadCutout.mockRejectedValue(new ImageUploadError('Your gallery is full.')),
      'Your gallery is full.',
    ],
    [
      'a failed upload',
      () => uploadCutout.mockRejectedValue(new Error('net')),
      "Couldn't remove the background",
    ],
  ] as const)('says so on the bar for %s, changing nothing', async (_n, arrange, words, run?) => {
    arrange();
    const t = setup();
    await removeBackgroundOf('img', t.deps, cutoutModule(run));
    expect(t.commitPicture).not.toHaveBeenCalled();
    expect(removeBackgroundRun()).toMatchObject({ kind: 'ended' });
    expect((removeBackgroundRun() as { message: string }).message).toContain(words);
  });

  it('stops quietly on Cancel', async () => {
    const t = setup();
    await removeBackgroundOf(
      'img',
      t.deps,
      cutoutModule(async (_p, opts) => {
        dismissRemoveBackground();
        throw (opts as { signal: AbortSignal }).signal.reason;
      }),
    );
    expect(t.commitPicture).not.toHaveBeenCalled();
    expect(removeBackgroundRun()).toBeNull();
  });

  it('runs one at a time: a second picture shows the busy notice for a moment', async () => {
    vi.useFakeTimers();
    try {
      const t = setup([picture(), picture({ id: 'img2', imageId: 'two' })]);
      let finish!: () => void;
      const first = removeBackgroundOf(
        'img',
        t.deps,
        cutoutModule(
          () =>
            new Promise((resolve) => {
              finish = () => resolve({ png, width: 1, height: 1, how: 'key' });
            }),
        ),
      );
      await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
      await removeBackgroundOf('img2', t.deps, cutoutModule());
      expect(removeBackgroundRun()).toMatchObject({ elementId: 'img', busyNotice: true });
      await removeBackgroundOf('img', t.deps, cutoutModule());
      vi.advanceTimersByTime(4000);
      expect(removeBackgroundRun()).toMatchObject({ busyNotice: false });
      finish();
      await first;
      expect(t.commitPicture).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does nothing where not allowed, for a cut-out already, or for no picture', async () => {
    const t = setup([
      picture({ originalImageId: 'x' }),
      picture({ id: 'empty', imageId: undefined }),
    ]);
    await removeBackgroundOf('img', t.deps, cutoutModule());
    await removeBackgroundOf('empty', t.deps, cutoutModule());
    await removeBackgroundOf('img', { ...t.deps, allowed: false }, cutoutModule());
    expect(removeBackgroundRun()).toBeNull();
    expect(readPicture).not.toHaveBeenCalled();
  });
});

describe('cutOutPicture', () => {
  const job = (over: Partial<Parameters<typeof cutOutPicture>[0]> = {}) => ({
    key: 'node:src',
    inline: true,
    read: async () => new Blob(['orig']),
    name: 'Logo (no background).png',
    upload: uploadCutout,
    stillShown: () => true,
    place: vi.fn(),
    ...over,
  });

  it("runs a picture that is not an image element, under the editor's own key, shown inline", async () => {
    const j = job();
    const seen: unknown[] = [];
    const placed = await cutOutPicture(
      j,
      cutoutModule(async () => {
        seen.push(removeBackgroundRun());
        return { png, width: 4, height: 3, how: 'key' };
      }),
    );
    expect(placed).toBe(true);
    expect(seen[0]).toMatchObject({ kind: 'running', elementId: 'node:src', inline: true });
    expect((uploadCutout.mock.calls[0]![0] as File).name).toBe('Logo (no background).png');
    expect(j.place).toHaveBeenCalledWith(
      { id: 'cut', width: 10, height: 8 },
      expect.objectContaining({ width: 4, height: 3 }),
    );
    expect(removeBackgroundRun()).toBeNull();
  });

  it('places nothing when the picture changed meanwhile, and ends inline', async () => {
    const j = job({ stillShown: () => false });
    expect(await cutOutPicture(j, cutoutModule())).toBe(false);
    expect(j.place).not.toHaveBeenCalled();
    expect(removeBackgroundRun()).toMatchObject({
      kind: 'ended',
      elementId: 'node:src',
      inline: true,
      message: 'The picture changed, so it was left as it is.',
    });
  });

  it('says an unreadable picture when its read throws', async () => {
    const j = job({
      read: async () => {
        throw new Error('blocked');
      },
    });
    expect(await cutOutPicture(j, cutoutModule())).toBe(false);
    expect(removeBackgroundRun()).toMatchObject({
      message: "Couldn't read this picture. Try again.",
    });
  });
});

describe('restoreOriginalOf', () => {
  it('swaps the original back and forgets it, as one picture change', () => {
    const t = setup([picture({ imageId: 'cut', originalImageId: 'orig' })]);
    restoreOriginalOf('img', t.deps);
    expect(t.commitPicture).toHaveBeenCalledTimes(1);
    expect(t.current()[0]).toMatchObject({ imageId: 'orig' });
    expect(t.current()[0]).not.toHaveProperty('originalImageId');
    expect(track).toHaveBeenCalledWith('ImageOriginalRestored');
  });

  it('does nothing without an original or where not allowed', () => {
    const t = setup([picture({ imageId: 'cut', originalImageId: 'orig' })]);
    restoreOriginalOf('img', { ...t.deps, allowed: false });
    restoreOriginalOf('missing', t.deps);
    expect(t.commitPicture).not.toHaveBeenCalled();
  });
});

describe('cutoutName', () => {
  it("uses the alt text, else Picture, and keeps a file name's characters safe", () => {
    expect(cutoutName('Logo: ACME / blue')).toBe('Logo  ACME   blue (no background).png');
    expect(cutoutName('  ')).toBe('Picture (no background).png');
    expect(cutoutName(undefined)).toBe('Picture (no background).png');
  });

  it('never ends its cut in half an emoji', () => {
    expect(cutoutName(`${'a'.repeat(79)}😀 more`)).toBe(`${'a'.repeat(79)} (no background).png`);
  });

  it("drops the source file's extension", () => {
    expect(cutoutName('01-person-brunette.jpg')).toBe('01-person-brunette (no background).png');
    expect(cutoutName('Logo.PNG ')).toBe('Logo (no background).png');
    expect(cutoutName('.jpeg')).toBe('Picture (no background).png');
    expect(cutoutName('v1.2 launch')).toBe('v1.2 launch (no background).png');
  });
});

describe('useRemoveBackground', () => {
  it('offers both handlers only where allowed', () => {
    const t = setup();
    expect(Object.keys(renderHook(() => useRemoveBackground(t.deps)).result.current)).toEqual([
      'removeBackground',
      'restoreOriginal',
    ]);
    expect(
      renderHook(() => useRemoveBackground({ ...t.deps, allowed: false })).result.current,
    ).toEqual({});
  });

  it('restores through the handler', () => {
    const t = setup([picture({ imageId: 'cut', originalImageId: 'orig' })]);
    renderHook(() => useRemoveBackground(t.deps)).result.current.restoreOriginal!('img');
    expect(t.current()[0]).toMatchObject({ imageId: 'orig' });
  });
});
