// @vitest-environment node
// The Images page on liveworkspace.app uploads to another site's api, so the browser asks that api first which headers
// it takes and stops the upload at one it doesn't name (liveworkspace/docs/specs/006-media/media.md "Team galleries";
// Work Tracker 2229). Each app's own Worker is asked here, about the headers the page's upload really sends.
import { fileURLToPath } from 'node:url';
import { APP_NAMES, type AppName } from '@liveworkspace/sites';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appLibraryHosts } from './http';

// The Workers runtime's own module, which node has not. Nothing here builds a room, so its base classes stay empty.
vi.mock('cloudflare:workers', () => ({
  DurableObject: class {},
  WorkerEntrypoint: class {},
}));

type Worker = {
  default: { fetch: (request: Request, env: object, ctx: object) => Promise<Response> };
};

// By path, never by name: an api is an app, which no package depends on.
const workerOf = async (app: AppName) =>
  (
    (await import(
      /* @vite-ignore */ fileURLToPath(
        new URL(`../../../../${app}/apps/api/src/index.ts`, import.meta.url),
      )
    )) as Worker
  ).default;

/** The request the page makes to upload a picture to `app`, for a team's Images page or My Work's. */
async function uploadTo(app: AppName, team: string | null): Promise<Request> {
  const sent: Request[] = [];
  vi.stubGlobal('createImageBitmap', async () => ({ width: 4, height: 3, close() {} }));
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    sent.push(new Request(url, init));
    return Response.json({ image: {}, deduped: false });
  });
  const { spaces } = appLibraryHosts(app, { token: async () => 'tok' });
  await spaces!(team).gallery!.upload!(new File(['x'], 'Q3 chart.png', { type: 'image/png' }));
  vi.unstubAllGlobals();
  expect(sent).toHaveLength(1);
  return sent[0]!;
}

const listOf = (res: Response, header: string) =>
  (res.headers.get(header) ?? '').split(',').map((name) => name.trim().toLowerCase());

afterEach(() => vi.unstubAllGlobals());

describe('an upload from the Images page on liveworkspace.app', () => {
  // A whole Worker is loaded for each app, which a busy machine takes its time over.
  it.each(APP_NAMES)('is let through by %s', { timeout: 60_000 }, async (app) => {
    const worker = await workerOf(app);
    for (const team of [null, 'team_1']) {
      const upload = await uploadTo(app, team);
      const headers = [...upload.headers.keys()];
      expect(headers).toEqual(
        expect.arrayContaining(['x-image-width', 'x-image-height', 'x-image-original-name']),
      );
      const answer = await worker.fetch(
        new Request(upload.url, {
          method: 'OPTIONS',
          headers: {
            Origin: 'https://www.liveworkspace.app',
            'Access-Control-Request-Method': upload.method,
            'Access-Control-Request-Headers': headers.join(','),
          },
        }),
        {},
        { waitUntil() {}, passThroughOnException() {} },
      );
      expect(answer.ok).toBe(true);
      expect(answer.headers.get('Access-Control-Allow-Origin')).toBe('*');
      expect(listOf(answer, 'Access-Control-Allow-Methods')).toContain(upload.method.toLowerCase());
      const allowed = listOf(answer, 'Access-Control-Allow-Headers');
      expect(headers.filter((name) => !allowed.includes(name))).toEqual([]);
    }
  });
});
