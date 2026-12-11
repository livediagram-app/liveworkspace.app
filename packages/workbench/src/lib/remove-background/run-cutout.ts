// The page's side of a cutout run (liveworkspace/docs/specs/011-workbench/remove-background.md "In the editor"): one worker per
// run, ended as soon as it answers, so its memory (the model alone is a few hundred MB while it runs) goes back at
// once. Cancel ends it mid-run. Loaded only when Remove Background is pressed (remove-background-lazy.test.ts).
import { MAX_IMAGE_BYTES } from '@liveworkspace/media';
import { CUTOUT_MAX_EDGE } from './cutout-math';
import { DEFAULT_ESTIMATE_MS } from './progress';
import type { CutoutFailure, CutoutRequest, CutoutResponse, CutoutStage } from './protocol';

export type CutoutProgress = { stage: CutoutStage; received?: number; total?: number };

export type CutoutResult = { png: Blob; width: number; height: number; how: 'key' | 'model' };

/** A run that ended without a cut-out, for the bar's sentence. */
export class CutoutError extends Error {
  readonly reason: CutoutFailure;
  constructor(reason: CutoutFailure) {
    super(`remove background failed: ${reason}`);
    this.name = 'CutoutError';
    this.reason = reason;
  }
}

export type WorkerLike = {
  postMessage(message: CutoutRequest): void;
  onmessage: ((e: MessageEvent<CutoutResponse>) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
  terminate(): void;
};

const newWorker = (): WorkerLike =>
  new Worker(new URL('./remove-background.worker.ts', import.meta.url), { type: 'module' });

// The time the model last took on this device, so the bar's finding stage fills over a fair span.
const ESTIMATE_KEY = 'liveworkspace:remove-background-ms';

export function readEstimateMs(storage: Pick<Storage, 'getItem'> | null = safeStorage()): number {
  const n = Number(storage?.getItem(ESTIMATE_KEY));
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_ESTIMATE_MS;
}

function saveEstimateMs(ms: number, storage: Pick<Storage, 'setItem'> | null = safeStorage()) {
  if (ms > 0) storage?.setItem(ESTIMATE_KEY, String(Math.round(ms)));
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Threads for the model: one, unless the page is cross-origin isolated (shared memory), then up to four. */
export function modelThreads(
  scope: {
    crossOriginIsolated?: boolean;
    navigator?: { hardwareConcurrency?: number };
  } = globalThis,
): number {
  if (!scope.crossOriginIsolated) return 1;
  return Math.max(1, Math.min(4, (scope.navigator?.hardwareConcurrency ?? 1) - 1));
}

// Cancel's reason: the signal's own when it is an Error (an AbortError DOMException), else an AbortError.
const abortReason = (signal: AbortSignal): Error =>
  signal.reason instanceof Error ? signal.reason : new DOMException('Cancelled', 'AbortError');

export function runCutout(
  picture: Blob,
  opts: {
    onProgress: (p: CutoutProgress) => void;
    signal: AbortSignal;
    createWorker?: () => WorkerLike;
  },
): Promise<CutoutResult> {
  return new Promise((resolve, reject) => {
    if (opts.signal.aborted) return reject(abortReason(opts.signal));
    let worker: WorkerLike;
    try {
      worker = (opts.createWorker ?? newWorker)();
    } catch {
      return reject(new CutoutError('no-features'));
    }
    let settled = false;
    const end = () => {
      settled = true;
      worker.terminate();
      opts.signal.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      if (settled) return;
      end();
      reject(abortReason(opts.signal));
    };
    opts.signal.addEventListener('abort', onAbort);
    worker.onmessage = ({ data }) => {
      if (settled) return;
      if (data.type === 'stage') opts.onProgress({ stage: data.stage });
      else if (data.type === 'download')
        opts.onProgress({ stage: 'downloading', received: data.received, total: data.total });
      else if (data.type === 'done') {
        end();
        if (data.how === 'model') saveEstimateMs(data.modelMs);
        resolve({ png: data.png, width: data.width, height: data.height, how: data.how });
      } else {
        end();
        reject(new CutoutError(data.reason));
      }
    };
    worker.onerror = () => {
      if (settled) return;
      end();
      reject(new CutoutError('model'));
    };
    worker.postMessage({
      type: 'start',
      picture,
      maxEdge: CUTOUT_MAX_EDGE,
      maxBytes: MAX_IMAGE_BYTES,
      threads: modelThreads(),
    });
  });
}
