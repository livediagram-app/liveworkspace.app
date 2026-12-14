// The Remove Background worker (liveworkspace/docs/specs/011-workbench/remove-background.md "Performance"): decoding, the key, the
// model, the mask and the PNG all run here, never on the page, so the editor never waits on them. One run a worker:
// the page ends it after `done` or `failed`, or at once on Cancel, which also stops a download mid-part.
import { canDraw, modelCapability } from './capability';
import { runCutoutRequest, type Decoded } from './cutout-pipeline';
import type { Size } from './cutout-math';
import { downloadModel } from './model-download';
import { MODEL_PARTS } from './model-files';
import type { CutoutRequest, CutoutResponse } from './protocol';

const scope = self as unknown as {
  postMessage: (message: CutoutResponse) => void;
  addEventListener: (type: 'message', fn: (e: MessageEvent<CutoutRequest>) => void) => void;
};

async function decode(picture: Blob): Promise<Decoded> {
  const bitmap = await createImageBitmap(picture);
  return {
    width: bitmap.width,
    height: bitmap.height,
    pixels: ({ width, height }: Size) => {
      const canvas = new OffscreenCanvas(width, height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, width, height);
      return ctx.getImageData(0, 0, width, height).data;
    },
  };
}

async function encodePng(rgba: Uint8ClampedArray, { width, height }: Size): Promise<Blob> {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.putImageData(new ImageData(rgba as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
  return canvas.convertToBlob({ type: 'image/png' });
}

async function runModel(model: Uint8Array, input: Float32Array, threads: number) {
  // The wasm-only build: no WebGPU or WebGL code, and its one WebAssembly file is emitted beside this worker.
  const ort = await import('onnxruntime-web/wasm');
  ort.env.wasm.numThreads = threads;
  ort.env.logLevel = 'error';
  const session = await ort.InferenceSession.create(model, {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  });
  try {
    const name = session.inputNames[0]!;
    const feeds = { [name]: new ort.Tensor('float32', input, [1, 3, 1024, 1024]) };
    const results = await session.run(feeds);
    return results[session.outputNames[0]!]!.data as Float32Array;
  } finally {
    await session.release();
  }
}

scope.addEventListener('message', ({ data }) => {
  if (data.type !== 'start') return;
  void runCutoutRequest(data, (message) => scope.postMessage(message), {
    decode,
    canDraw: () => canDraw(),
    modelCapability: () => modelCapability(),
    loadModel: (onBytes) => downloadModel(MODEL_PARTS, { onBytes }),
    runModel,
    encodePng,
    now: () => performance.now(),
  });
});
