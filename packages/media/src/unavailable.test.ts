import { describe, expect, it } from 'vitest';
import { createMediaClient } from './client';
import { isMediaUnavailable, MediaUnavailableError } from './unavailable';

// liveworkspace/docs/specs/006-media/media.md "A read the service fails" (Work Tracker 2010): a picture's record and
// bytes read answer the picture or null, throw MediaUnavailableError for the service's own failure or no answer, and a
// plain error for anything else.

const clientAnswering = (answer: () => Response | Promise<Response>) =>
  createMediaClient({ app: 'liveplanner.app', key: 'k', fetch: async () => answer() });

const reads = [
  ['get', (c: ReturnType<typeof clientAnswering>) => c.get('img_1')],
  ['bytes', (c: ReturnType<typeof clientAnswering>) => c.bytes('img_1')],
] as const;

describe.each(reads)('%s', (_name, read) => {
  it('answers null for a picture the service does not hold', async () => {
    expect(
      await read(clientAnswering(() => Response.json({ error: 'not_found' }, { status: 404 }))),
    ).toBeNull();
  });

  it.each([500, 502, 503, 401])(
    'throws MediaUnavailableError for the service answering %i',
    async (status) => {
      const err = await read(
        clientAnswering(() => Response.json({ error: 'storage_unavailable' }, { status })),
      ).catch((e: unknown) => e);
      expect(isMediaUnavailable(err)).toBe(true);
      expect((err as MediaUnavailableError).status).toBe(status);
    },
  );

  it('throws MediaUnavailableError, status null, when the service cannot be reached', async () => {
    const err = await read(
      clientAnswering(() => Promise.reject(new TypeError('fetch failed'))),
    ).catch((e: unknown) => e);
    expect(isMediaUnavailable(err)).toBe(true);
    expect((err as MediaUnavailableError).status).toBeNull();
    expect((err as Error).message).toContain('unreached');
    expect((err as Error).cause).toBeInstanceOf(TypeError);
  });

  it.each([400, 403])(
    'throws a plain error for an answer that is a bug in the read (%i)',
    async (status) => {
      const err = await read(
        clientAnswering(() => Response.json({ error: 'bad_request' }, { status })),
      ).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(Error);
      expect(isMediaUnavailable(err)).toBe(false);
      expect((err as Error).message).toContain(String(status));
    },
  );
});

describe('get', () => {
  it('throws MediaUnavailableError for a success that is not the service (an HTML page)', async () => {
    const err = await clientAnswering(
      () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }),
    )
      .get('img_1')
      .catch((e: unknown) => e);
    expect(isMediaUnavailable(err)).toBe(true);
    expect((err as MediaUnavailableError).status).toBe(502);
  });
});

describe('bytes', () => {
  it("lets a failed answer's body go", async () => {
    let cancelled = false;
    const body = new ReadableStream({
      cancel() {
        cancelled = true;
      },
    });
    await clientAnswering(() => new Response(body, { status: 503 }))
      .bytes('img_1')
      .catch(() => {});
    expect(cancelled).toBe(true);
  });
});
