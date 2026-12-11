import { describe, expect, it, vi } from 'vitest';
import {
  CutoutError,
  modelThreads,
  readEstimateMs,
  runCutout,
  type WorkerLike,
} from './run-cutout';
import { DEFAULT_ESTIMATE_MS } from './progress';
import type { CutoutRequest, CutoutResponse } from './protocol';

// liveworkspace/docs/specs/011-workbench/remove-background.md "In the editor": one worker a run, ended when it answers or on Cancel.

function fakeWorker() {
  const worker: WorkerLike & {
    sent: CutoutRequest[];
    terminated: boolean;
    say(data: CutoutResponse): void;
    fail(): void;
  } = {
    sent: [],
    terminated: false,
    onmessage: null,
    onerror: null,
    postMessage(m) {
      worker.sent.push(m);
    },
    terminate() {
      worker.terminated = true;
    },
    say(data) {
      worker.onmessage?.({ data } as MessageEvent<CutoutResponse>);
    },
    fail() {
      worker.onerror?.({ message: 'boom' } as ErrorEvent);
    },
  };
  return worker;
}

const picture = new Blob(['p']);

describe('runCutout', () => {
  it('sends the picture, reports stages and the download, and ends the worker with the cut-out', async () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => kept.set(k, v),
    });
    const worker = fakeWorker();
    const onProgress = vi.fn();
    const done = runCutout(picture, {
      onProgress,
      signal: new AbortController().signal,
      createWorker: () => worker,
    });
    expect(worker.sent[0]).toMatchObject({ type: 'start', picture, maxEdge: 2560, threads: 1 });
    worker.say({ type: 'stage', stage: 'preparing' });
    worker.say({ type: 'download', received: 1, total: 2 });
    const png = new Blob(['png']);
    worker.say({ type: 'done', png, width: 3, height: 4, how: 'model', modelMs: 1234 });
    worker.say({ type: 'stage', stage: 'finding' });
    await expect(done).resolves.toEqual({ png, width: 3, height: 4, how: 'model' });
    expect(onProgress.mock.calls).toEqual([
      [{ stage: 'preparing' }],
      [{ stage: 'downloading', received: 1, total: 2 }],
    ]);
    expect(worker.terminated).toBe(true);
    expect(readEstimateMs()).toBe(1234);
    vi.unstubAllGlobals();
  });

  it('rejects with the reason the worker gives, and on a worker error', async () => {
    const a = fakeWorker();
    const failed = runCutout(picture, {
      onProgress: () => {},
      signal: new AbortController().signal,
      createWorker: () => a,
    });
    a.say({ type: 'failed', reason: 'no-subject' });
    await expect(failed).rejects.toMatchObject({ reason: 'no-subject' });
    const b = fakeWorker();
    const broken = runCutout(picture, {
      onProgress: () => {},
      signal: new AbortController().signal,
      createWorker: () => b,
    });
    b.fail();
    await expect(broken).rejects.toBeInstanceOf(CutoutError);
    expect(b.terminated).toBe(true);
  });

  it('ends the worker at once on Cancel', async () => {
    const worker = fakeWorker();
    const controller = new AbortController();
    const run = runCutout(picture, {
      onProgress: () => {},
      signal: controller.signal,
      createWorker: () => worker,
    });
    controller.abort(new DOMException('Cancelled', 'AbortError'));
    await expect(run).rejects.toMatchObject({ name: 'AbortError' });
    expect(worker.terminated).toBe(true);
  });

  it('never starts for an aborted signal, and says no-features when no worker starts', async () => {
    const controller = new AbortController();
    controller.abort(new DOMException('Cancelled', 'AbortError'));
    await expect(
      runCutout(picture, { onProgress: () => {}, signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    await expect(
      runCutout(picture, {
        onProgress: () => {},
        signal: new AbortController().signal,
        createWorker: () => {
          throw new Error('no workers');
        },
      }),
    ).rejects.toMatchObject({ reason: 'no-features' });
  });
});

describe('readEstimateMs', () => {
  it('falls back to the default for nothing or nonsense', () => {
    expect(readEstimateMs(null)).toBe(DEFAULT_ESTIMATE_MS);
    expect(readEstimateMs({ getItem: () => 'abc' })).toBe(DEFAULT_ESTIMATE_MS);
    expect(readEstimateMs({ getItem: () => '900' })).toBe(900);
  });
});

describe('modelThreads', () => {
  it('is one unless cross-origin isolated, then up to four, leaving a core', () => {
    expect(modelThreads({})).toBe(1);
    expect(
      modelThreads({ crossOriginIsolated: true, navigator: { hardwareConcurrency: 16 } }),
    ).toBe(4);
    expect(modelThreads({ crossOriginIsolated: true, navigator: { hardwareConcurrency: 2 } })).toBe(
      1,
    );
    expect(modelThreads({ crossOriginIsolated: true })).toBe(1);
  });
});
