// One cutout run, as the worker does it (liveworkspace/docs/specs/011-workbench/remove-background.md "How the cut-out is made"):
// decode the picture at the cut-out's size, key a flat ground or run the model, keep the subject, encode a PNG under
// the gallery's cap. The browser pieces (decoding, drawing, the model) come in as deps so the order and every failure
// are tested in Node; remove-background.worker.ts binds the real ones.
import { flatBackgroundAlpha } from './flat-background';
import {
  MIN_SUBJECT_SHARE,
  MODEL_SIZE,
  applyAlpha,
  cutoutSize,
  maskFromOutput,
  modelInput,
  nextCutoutSize,
  scaleAlpha,
  subjectShare,
  type Size,
} from './cutout-math';
import type { ModelCapability } from './capability';
import type { CutoutFailure, CutoutRequest, CutoutResponse } from './protocol';

/** A decoded picture: its size, and its pixels drawn at a given size. */
export type Decoded = {
  width: number;
  height: number;
  pixels: (size: Size) => Uint8ClampedArray;
};

export type PipelineDeps = {
  decode: (picture: Blob) => Promise<Decoded>;
  canDraw: () => boolean;
  modelCapability: () => ModelCapability;
  /** The model's bytes, reporting download progress. */
  loadModel: (onBytes: (received: number, total: number) => void) => Promise<Uint8Array>;
  /** Runs the model on a MODEL_SIZE-square input tensor; answers its raw output. */
  runModel: (model: Uint8Array, input: Float32Array, threads: number) => Promise<ArrayLike<number>>;
  /** The RGBA at `size` as a PNG. */
  encodePng: (rgba: Uint8ClampedArray, size: Size) => Promise<Blob>;
  now: () => number;
};

class Failed extends Error {
  readonly reason: CutoutFailure;
  constructor(reason: CutoutFailure) {
    super(reason);
    this.reason = reason;
  }
}

/** Runs `request`, posting each stage and its end. Never throws: a failure is posted. */
export async function runCutoutRequest(
  request: CutoutRequest,
  post: (message: CutoutResponse) => void,
  deps: PipelineDeps,
): Promise<void> {
  try {
    post({ type: 'stage', stage: 'preparing' });
    if (!deps.canDraw()) throw new Failed('no-features');
    const decoded = await deps.decode(request.picture).catch(() => {
      throw new Failed('read');
    });
    let size = cutoutSize(decoded.width, decoded.height, request.maxEdge);
    let rgba = decoded.pixels(size);
    let alpha = flatBackgroundAlpha(rgba, size.width, size.height);
    let how: 'key' | 'model' = 'key';
    let modelMs = 0;
    if (!alpha) {
      how = 'model';
      const capability = deps.modelCapability();
      if (capability !== 'ok') throw new Failed(capability);
      const model = await deps
        .loadModel((received, total) => post({ type: 'download', received, total }))
        .catch(() => {
          throw new Failed('download');
        });
      post({ type: 'stage', stage: 'finding' });
      const started = deps.now();
      const input = modelInput(decoded.pixels({ width: MODEL_SIZE, height: MODEL_SIZE }));
      const output = await deps.runModel(model, input, request.threads).catch(() => {
        throw new Failed('model');
      });
      modelMs = deps.now() - started;
      alpha = scaleAlpha(maskFromOutput(output), MODEL_SIZE, MODEL_SIZE, size.width, size.height);
    }
    if (subjectShare(alpha) < MIN_SUBJECT_SHARE) throw new Failed('no-subject');
    applyAlpha(rgba, alpha);
    let png = await deps.encodePng(rgba, size);
    // Over the gallery's cap: the cut-out drawn smaller until it fits.
    while (png.size > request.maxBytes) {
      const next = nextCutoutSize(size);
      if (!next) throw new Failed('model');
      const smaller = scaleRgba(rgba, size, next);
      size = next;
      rgba = smaller;
      png = await deps.encodePng(rgba, size);
    }
    post({ type: 'done', png, width: size.width, height: size.height, how, modelMs });
  } catch (e) {
    post({ type: 'failed', reason: e instanceof Failed ? e.reason : 'model' });
  }
}

/** A bilinear downscale of RGBA with colour weighted by alpha, so a transparent pixel's colour never
 *  bleeds into the edge. */
export function scaleRgba(rgba: Uint8ClampedArray, from: Size, to: Size): Uint8ClampedArray {
  const out = new Uint8ClampedArray(to.width * to.height * 4);
  const fx = from.width / to.width;
  const fy = from.height / to.height;
  for (let y = 0; y < to.height; y++) {
    const sy = Math.min(Math.max((y + 0.5) * fy - 0.5, 0), from.height - 1);
    const y0 = Math.floor(sy);
    const y1 = Math.min(y0 + 1, from.height - 1);
    const wy = sy - y0;
    for (let x = 0; x < to.width; x++) {
      const sx = Math.min(Math.max((x + 0.5) * fx - 0.5, 0), from.width - 1);
      const x0 = Math.floor(sx);
      const x1 = Math.min(x0 + 1, from.width - 1);
      const wx = sx - x0;
      const taps: [number, number][] = [
        [y0 * from.width + x0, (1 - wx) * (1 - wy)],
        [y0 * from.width + x1, wx * (1 - wy)],
        [y1 * from.width + x0, (1 - wx) * wy],
        [y1 * from.width + x1, wx * wy],
      ];
      let a = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      for (const [p, w] of taps) {
        const pa = rgba[p * 4 + 3]! * w;
        a += pa;
        r += rgba[p * 4]! * pa;
        g += rgba[p * 4 + 1]! * pa;
        b += rgba[p * 4 + 2]! * pa;
      }
      const o = (y * to.width + x) * 4;
      out[o + 3] = Math.round(a);
      if (a > 0) {
        out[o] = Math.round(r / a);
        out[o + 1] = Math.round(g / a);
        out[o + 2] = Math.round(b / a);
      }
    }
  }
  return out;
}
