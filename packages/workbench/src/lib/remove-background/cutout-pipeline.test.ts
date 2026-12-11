import { describe, expect, it, vi } from 'vitest';
import { MODEL_SIZE, type Size } from './cutout-math';
import { runCutoutRequest, scaleRgba, type PipelineDeps } from './cutout-pipeline';
import type { ModelCapability } from './capability';
import type { CutoutRequest, CutoutResponse } from './protocol';

// liveworkspace/docs/specs/011-workbench/remove-background.md "How the cut-out is made", "Devices" and "Failures": the worker's run,
// with the browser's pieces faked.

type Paint = (x: number, y: number, size: Size) => [number, number, number];
const decoded = (width: number, height: number, paint: Paint) => ({
  width,
  height,
  pixels: (size: Size) => {
    const rgba = new Uint8ClampedArray(size.width * size.height * 4);
    for (let y = 0; y < size.height; y++)
      for (let x = 0; x < size.width; x++)
        rgba.set([...paint(x, y, size), 255], (y * size.width + x) * 4);
    return rgba;
  },
});
// A logo: a dark square on white.
const logo: Paint = (x, y, s) =>
  x > s.width / 4 && x < (3 * s.width) / 4 && y > s.height / 4 && y < (3 * s.height) / 4
    ? [10, 10, 10]
    : [255, 255, 255];
// A photo: no flat border.
const photo: Paint = (x, y) => [(x * 7) % 256, (y * 11) % 256, ((x + y) * 3) % 256];

const request: CutoutRequest = {
  type: 'start',
  picture: new Blob(['x']),
  maxEdge: 64,
  maxBytes: 1000,
  threads: 1,
};

function deps(over: Partial<PipelineDeps> = {}): PipelineDeps {
  return {
    decode: async () => decoded(80, 40, logo),
    canDraw: () => true,
    modelCapability: () => 'ok',
    loadModel: async (onBytes) => {
      onBytes(5, 10);
      onBytes(10, 10);
      return new Uint8Array(1);
    },
    // A subject in the middle of the model's square.
    runModel: async () => {
      const out = new Float32Array(MODEL_SIZE * MODEL_SIZE);
      for (let y = 400; y < 600; y++) out.fill(1, y * MODEL_SIZE + 400, y * MODEL_SIZE + 600);
      return out;
    },
    encodePng: async () => new Blob(['png']),
    now: (() => {
      let t = 0;
      return () => (t += 100);
    })(),
    ...over,
  };
}

async function run(d: PipelineDeps, req = request) {
  const posted: CutoutResponse[] = [];
  await runCutoutRequest(req, (m) => posted.push(m), d);
  return posted;
}

describe('runCutoutRequest', () => {
  it('keys a flat ground without the model, at the cut-out size', async () => {
    const loadModel = vi.fn();
    const posted = await run(deps({ loadModel }));
    expect(loadModel).not.toHaveBeenCalled();
    expect(posted[0]).toEqual({ type: 'stage', stage: 'preparing' });
    expect(posted.at(-1)).toMatchObject({
      type: 'done',
      how: 'key',
      width: 64,
      height: 32,
      modelMs: 0,
    });
  });

  it('runs the model on anything else, reporting the download and the finding stage', async () => {
    const posted = await run(deps({ decode: async () => decoded(50, 50, photo) }));
    expect(posted).toContainEqual({ type: 'download', received: 5, total: 10 });
    expect(posted).toContainEqual({ type: 'stage', stage: 'finding' });
    expect(posted.at(-1)).toMatchObject({ type: 'done', how: 'model', width: 50, modelMs: 100 });
  });

  it('draws the cut-out smaller until the PNG fits under the cap', async () => {
    const encodePng = vi.fn(
      async (_rgba: Uint8ClampedArray, size: Size) =>
        new Blob([new Uint8Array(size.width > 40 ? 5000 : 10)]),
    );
    const posted = await run(deps({ encodePng }));
    expect(encodePng).toHaveBeenCalledTimes(3);
    expect(posted.at(-1)).toMatchObject({ type: 'done', width: 36, height: 18 });
  });

  it.each([
    ['no drawing in the worker', { canDraw: () => false }, 'no-features'],
    ['an unreadable picture', { decode: () => Promise.reject(new Error('bad')) }, 'read'],
    [
      'a device without the features',
      { modelCapability: (): ModelCapability => 'no-features' },
      'no-features',
    ],
    [
      'a device short of memory',
      { modelCapability: (): ModelCapability => 'low-memory' },
      'low-memory',
    ],
    ['a failed download', { loadModel: () => Promise.reject(new Error('net')) }, 'download'],
    ['a failed model', { runModel: () => Promise.reject(new Error('wasm')) }, 'model'],
    [
      'no subject',
      { runModel: async () => new Float32Array(MODEL_SIZE * MODEL_SIZE) },
      'no-subject',
    ],
    ['an encoder failure', { encodePng: () => Promise.reject(new Error('png')) }, 'model'],
  ] as const)('posts a failure for %s', async (_name, over, reason) => {
    const decode = 'decode' in over ? over.decode : async () => decoded(50, 50, photo);
    const posted = await run(deps({ decode, ...over }));
    expect(posted.at(-1)).toEqual({ type: 'failed', reason });
  });

  it('fails once the PNG cannot get smaller', async () => {
    const posted = await run(deps({ encodePng: async () => new Blob([new Uint8Array(5000)]) }));
    expect(posted.at(-1)).toEqual({ type: 'failed', reason: 'model' });
  });
});

describe('scaleRgba', () => {
  it("weights colour by alpha, so a clear pixel's colour never bleeds in", () => {
    const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 0]);
    const out = scaleRgba(rgba, { width: 2, height: 1 }, { width: 1, height: 1 });
    expect([...out]).toEqual([255, 0, 0, 128]);
  });

  it('leaves a fully clear result clear', () => {
    const out = scaleRgba(
      new Uint8ClampedArray(8),
      { width: 2, height: 1 },
      { width: 1, height: 1 },
    );
    expect([...out]).toEqual([0, 0, 0, 0]);
  });
});
