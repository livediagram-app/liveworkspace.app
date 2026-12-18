import { describe, expect, it } from 'vitest';
import { ApiError, createApiClient } from '@liveworkspace/api-client';
import { VerbRefusal, type VerbContext } from '../define';
import { contextOf, TEST_HOST } from '../testing/product';
import { createImageGetVerb } from './image-get';

// liveworkspace/docs/specs/023-cli/cli.md "Pictures": one picture an item holds, through the app's picture route.

const be32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const PNG = new Uint8Array([
  0x89,
  0x50,
  0x4e,
  0x47,
  0x0d,
  0x0a,
  0x1a,
  0x0a,
  ...be32(13),
  0x49,
  0x48,
  0x44,
  0x52,
  ...be32(640),
  ...be32(480),
  8,
  6,
  0,
  0,
  0,
]);
const PDF = new TextEncoder().encode('%PDF-1.7\n% a bill\n');

// The picture route: what each picture is and the item that places it; anything else 404.
function routeApi(pictures: Record<string, { bytes: Uint8Array; on: string }>, status?: number) {
  const asked: string[] = [];
  const api = createApiClient({
    baseUrl: `${TEST_HOST}/api`,
    headers: () => ({}),
    fetch: async (request) => {
      const url = new URL(request.url);
      asked.push(`${url.pathname}${url.search}`);
      if (status) return new Response('{"error":"rate_limited"}', { status });
      const id = url.pathname.replace('/api/images/', '');
      const picture = pictures[id];
      if (!picture || url.searchParams.get('p') !== picture.on)
        return Response.json({ error: 'not_found' }, { status: 404 });
      return new Response(picture.bytes.slice().buffer, {
        headers: { 'Content-Type': 'image/png' },
      });
    },
  });
  return { api, asked };
}

// A plan app, which names its item by p, resolving any address to the plan id "plan-a".
const imageGet = createImageGetVerb({
  cli: 'acme',
  app: 'liveplanner.app',
  word: 'plan',
  resolveItem: async (_ctx, input) =>
    input === 'Shared'
      ? { id: 'plan-s', shareCode: 'code-1' }
      : { id: input === 'Bug triage' ? 'plan-a' : input },
});

// What a run refused with; a run that answers fails the test.
const failure = (done: Promise<unknown>) =>
  done.then(
    () => {
      throw new Error('expected a refusal');
    },
    (e: unknown) => e as VerbRefusal & ApiError,
  );

function run(
  api: ReturnType<typeof routeApi>['api'],
  args: Record<string, unknown>,
  more: Partial<VerbContext> = {},
) {
  const written = new Map<string, Uint8Array>();
  const shareCodes: string[] = [];
  const ctx = contextOf(api, shareCodes, [], {
    writeBytes: async (path, bytes) => void written.set(path, bytes),
    ...more,
  });
  return { written, shareCodes, done: imageGet.run!(ctx, imageGet.input.parse(args)) };
}

describe('image get', () => {
  it('saves a picture the plan holds, as stored, named by its id and type', async () => {
    const { api, asked } = routeApi({ 'img-1': { bytes: PNG, on: 'plan-a' } });
    const { written, done } = run(api, { item: 'Bug triage', picture: 'img-1' });
    const out = await done;
    expect(asked).toEqual(['/api/images/img-1?p=plan-a']);
    expect(out).toEqual({
      id: 'img-1',
      item: 'plan-a',
      path: 'img-1.png',
      type: 'image/png',
      size: PNG.byteLength,
      width: 640,
      height: 480,
    });
    expect(written.get('img-1.png')).toEqual(PNG);
    expect(imageGet.text!(out)).toEqual(['saved img-1.png image/png 640x480 29 B']);
    expect(imageGet.quiet!(out)).toEqual(['img-1.png']);
  });

  it('takes a picture’s link alone, its plan from the link, and writes where -o says', async () => {
    const { api, asked } = routeApi({ 'img-1': { bytes: PNG, on: 'plan-b' } });
    const { written, done } = run(api, {
      item: `${TEST_HOST}/api/images/img-1?p=plan-b`,
      out: 'shots/bug.png',
    });
    expect((await done).path).toBe('shots/bug.png');
    expect(asked).toEqual(['/api/images/img-1?p=plan-b']);
    expect(written.has('shots/bug.png')).toBe(true);
  });

  it('applies a shared plan’s share code before the read', async () => {
    const { api } = routeApi({ 'img-1': { bytes: PNG, on: 'plan-s' } });
    const { shareCodes, done } = run(api, { item: 'Shared', picture: 'img-1' });
    await done;
    expect(shareCodes).toEqual(['code-1']);
  });

  it('saves a PDF an email brought as a .pdf, with no pixels', async () => {
    const { api } = routeApi({ bill: { bytes: PDF, on: 'plan-a' } });
    const out = await run(api, { item: 'plan-a', picture: 'bill' }).done;
    expect(out).toMatchObject({ path: 'bill.pdf', type: 'application/pdf', width: null });
    expect(imageGet.text!(out)).toEqual([`saved bill.pdf application/pdf ${PDF.byteLength} B`]);
  });

  it('saves bytes it can’t name as a .bin', async () => {
    const { api } = routeApi({ odd: { bytes: new Uint8Array([1, 2, 3]), on: 'plan-a' } });
    const out = await run(api, { item: 'plan-a', picture: 'odd' }).done;
    expect(out).toMatchObject({ path: 'odd.bin', type: 'application/octet-stream', size: 3 });
  });

  it('refuses a picture the route will not serve as not found, in words', async () => {
    const { api } = routeApi({ 'img-1': { bytes: PNG, on: 'plan-a' } });
    const err = await failure(run(api, { item: 'plan-z', picture: 'img-1' }).done);
    expect(err).toBeInstanceOf(VerbRefusal);
    expect(err).toMatchObject({
      status: 404,
      message: 'no picture img-1 you can read in plan plan-z',
    });
  });

  it('passes on any other failure as the api’s', async () => {
    const { api } = routeApi({}, 429);
    const err = await failure(run(api, { item: 'plan-a', picture: 'img-1' }).done);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(429);
  });

  it('never sends the token to another host a link names', async () => {
    const { api, asked } = routeApi({});
    const err = await failure(
      run(api, {
        item: 'https://evil.example/api/images/img-1?p=plan-a',
      }).done,
    );
    expect(err).toMatchObject({ code: 'usage' });
    expect(err.message).toContain('https://evil.example is not the host this profile uses');
    expect(err.hint).toContain('liveworkspace image get');
    expect(asked).toEqual([]);
  });

  it('refuses what is no picture, a link with no plan, a link to another plan, and no file to write', async () => {
    const { api, asked } = routeApi({});
    const refusal = (args: Record<string, unknown>, more?: Partial<VerbContext>) =>
      run(api, args, more).done.catch((e: VerbRefusal) => e.message);
    expect(await refusal({ item: 'plan-a', picture: 'two words' })).toBe(
      "two words is not a picture's id or link",
    );
    expect(await refusal({ item: `${TEST_HOST}/api/images/img-1` })).toContain('names no plan');
    expect(await refusal({ item: 'plan-a', picture: '/api/images/img-1?p=plan-b' })).toBe(
      'the link names plan plan-b, not plan-a',
    );
    expect(await refusal({ item: 'plan-a', picture: 'img-1' }, { writeBytes: undefined })).toBe(
      'this front door writes no files',
    );
    expect(asked).toEqual([]);
  });
});
