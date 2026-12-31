// The media service counts its own failures (liveworkspace/docs/specs/006-media/media.md "Telemetry", Work Tracker 2011):
// a crash and a storage outage, each with its route, under the app that called, bounded per type.
import { unavailableD1 } from '@liveworkspace/platform-kit/testing/unavailable-d1';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from './index';
import type { Env } from './env';
import {
  CAP_WINDOW_MS,
  PER_TYPE_CAP,
  reportMediaFailure,
  resetMediaTelemetryCaps,
} from './telemetry';
import { testDb, type TestDb } from './test-sqlite-d1';

type Sent = { url: string; key: string | null; body: { app: string; events: unknown[] } };

let db: TestDb;
let sent: Sent[];
let waiting: Promise<unknown>[];
let env: Env;

const ctx = { waitUntil: (p: Promise<unknown>) => void waiting.push(p) } as ExecutionContext;
const settle = () => Promise.all(waiting);

beforeEach(() => {
  resetMediaTelemetryCaps();
  sent = [];
  waiting = [];
  vi.spyOn(console, 'error').mockImplementation(() => {});
  db = testDb();
  env = {
    ...db.env,
    TELEMETRY_URL: 'https://t.example/api/telemetry',
    TELEMETRY_KEY_LIVEDIAGRAM: 'tel-ld',
    TELEMETRY: {
      fetch: async (input: string | Request, init?: RequestInit) => {
        const request = new Request(input, init);
        sent.push({
          url: request.url,
          key: request.headers.get('X-Telemetry-Key'),
          body: await request.json(),
        });
        return new Response(null, { status: 204 });
      },
    } as unknown as Fetcher,
  };
});

afterEach(() => vi.restoreAllMocks());

const bytesRequest = (app: string | null = 'livediagram.app') =>
  new Request('https://liveworkspace.app/api/media/app/images/img_123/bytes', {
    headers: { Authorization: 'Bearer ld-key', ...(app ? { 'X-Media-App': app } : {}) },
  });

describe('the media service’s own telemetry', () => {
  it('counts an uncaught error as a crash with its route, under the calling app', async () => {
    const get = vi.fn().mockRejectedValue(new Error('R2 get failed: internal error (10001)'));
    const broken = { ...env, MEDIA: { get } as unknown as R2Bucket };

    const res = await worker.fetch(bytesRequest(), broken, ctx);
    await settle();

    expect(res.status).toBe(500);
    expect(sent).toEqual([
      {
        url: 'https://t.example/api/telemetry/events',
        key: 'tel-ld',
        body: {
          app: 'livediagram.app',
          events: [
            { category: 'Error', action: 'Api', type: 'Internal.Get.Media.App.Images.Bytes' },
          ],
        },
      },
    ]);
  });

  it('counts a failed storage read as unavailable, with its route, and still answers 503', async () => {
    const res = await worker.fetch(bytesRequest(), { ...env, MEDIA_DB: unavailableD1() }, ctx);
    await settle();

    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'storage_unavailable' });
    expect(sent.map((s) => s.body.events)).toEqual([
      [{ category: 'Error', action: 'Api', type: 'Unavailable.Get.Media.App.Images.Bytes' }],
    ]);
  });

  it('counts nothing for a request that names no app, a key it lacks, or no service to tell', async () => {
    const down = { ...env, MEDIA_DB: unavailableD1() };
    await worker.fetch(bytesRequest(null), down, ctx);
    await worker.fetch(bytesRequest('liveplanner.app'), down, ctx);
    await worker.fetch(
      bytesRequest(),
      { ...down, TELEMETRY: undefined, TELEMETRY_URL: undefined },
      ctx,
    );
    await settle();
    expect(sent).toEqual([]);
  });

  it('answers as usual when the telemetry service fails or the Worker has no execution context', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // Past the binding the event goes to the public address, which is no real one: unstubbed, the test waits on the
    // network for as long as it takes to say so.
    const publicFetch = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('public address unreachable'));
    const failing = {
      ...env,
      MEDIA_DB: unavailableD1(),
      TELEMETRY: {
        fetch: async () => {
          throw new Error('unreachable');
        },
      } as unknown as Fetcher,
    };
    const res = await worker.fetch(bytesRequest(), failing, ctx);
    await settle();
    expect(res.status).toBe(503);
    expect(publicFetch).toHaveBeenCalledExactlyOnceWith(
      'https://t.example/api/telemetry/events',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(warn).toHaveBeenCalledWith('[telemetry] media failure not sent', expect.any(Error));

    const noContext = await worker.fetch(bytesRequest(), { ...env, MEDIA_DB: unavailableD1() });
    await settle();
    expect(noContext.status).toBe(503);
  });

  it('sends at most the cap of one type in a window, then again once it lapses', async () => {
    const request = bytesRequest();
    const report = (now: number) =>
      reportMediaFailure(env, ctx, request, 'Internal', 'Get.Media.App.Images.Bytes', now);
    for (let i = 0; i < PER_TYPE_CAP + 25; i++) report(1_000);
    await settle();
    expect(sent).toHaveLength(PER_TYPE_CAP);

    // Another type is its own count.
    reportMediaFailure(env, ctx, request, 'Unavailable', 'Get.Media.App.Images.Bytes', 1_000);
    await settle();
    expect(sent).toHaveLength(PER_TYPE_CAP + 1);

    report(1_000 + CAP_WINDOW_MS);
    await settle();
    expect(sent).toHaveLength(PER_TYPE_CAP + 2);
  });
});
