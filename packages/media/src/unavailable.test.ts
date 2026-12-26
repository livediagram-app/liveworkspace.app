import { afterEach, describe, expect, it, vi } from 'vitest';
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

// Every other call an app makes for a person reads the service's answer: unreached reads as the service failing, so
// the app answers its own 503 and counts no crash. A purge, a merge and a deleted account throw, so they are tried again.
describe('the service unreached', () => {
  afterEach(() => vi.restoreAllMocks());
  const down = () => clientAnswering(() => Promise.reject(new TypeError('fetch failed')));
  const upload = {
    owner: 'o',
    bytes: new ArrayBuffer(1),
    contentType: 'image/png',
    byteSize: 1,
    width: 1,
    height: 1,
  };

  it.each([
    ['list', (c: ReturnType<typeof down>) => c.list('o')],
    ['upload', (c: ReturnType<typeof down>) => c.upload(upload)],
    ['remove', (c: ReturnType<typeof down>) => c.remove('o', 'i')],
    ['usage', (c: ReturnType<typeof down>) => c.usage('o')],
    ['unused', (c: ReturnType<typeof down>) => c.unused('o', 'd', ['i'])],
    ['the Library', (c: ReturnType<typeof down>) => c.library.list({ owner: 'o', teams: [] }, [])],
    ['walkthroughs', (c: ReturnType<typeof down>) => c.walkthroughs.list('d')],
  ])('answers %s as a 503', async (_name, ask) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await ask(down())).toEqual({
      ok: false,
      status: 503,
      body: { error: 'media_unreached' },
    });
  });

  it.each([
    ['syncRefs', (c: ReturnType<typeof down>) => c.syncRefs({ documents: [] })],
    ['mergeOwner', (c: ReturnType<typeof down>) => c.mergeOwner('a', 'b')],
    ['forgetOwner', (c: ReturnType<typeof down>) => c.forgetOwner('a')],
    ['a walkthrough purge', (c: ReturnType<typeof down>) => c.walkthroughs.purge('d')],
  ])('throws MediaUnavailableError from %s', async (_name, ask) => {
    expect(isMediaUnavailable(await ask(down()).catch((e: unknown) => e))).toBe(true);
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
