import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES } from '@liveworkspace/media';
import { VerbRefusal } from '../define';
import { fakeApi } from '../testing/product';
import {
  addImage,
  decodeImageData,
  fetchImageUrl,
  IMAGE_FETCH_USER_AGENT,
  nameFromUrl,
  prepareImage,
  refusedLimitWords,
  uploadToGallery,
  type PreparedImage,
} from './upload';

const WORDS = { list: 'list_images', remove: 'delete_image' };

const be32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
// The first bytes of a PNG of `w` by `h`: what the sniff and the size reader read.
const png = (w = 64, h = 48) =>
  new Uint8Array([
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
    ...be32(w),
    ...be32(h),
    8,
    6,
    0,
    0,
    0,
  ]);
const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

// The refusal a call throws, for its words.
async function refusalOf(run: () => unknown): Promise<VerbRefusal> {
  try {
    await run();
  } catch (err) {
    if (err instanceof VerbRefusal) return err;
    throw err;
  }
  throw new Error('no refusal');
}

const stored = (over: Record<string, unknown> = {}) => ({
  id: 'img-1',
  contentType: 'image/png',
  byteSize: 33,
  width: 64,
  height: 48,
  originalName: 'chart.png',
  createdAt: Date.UTC(2026, 10, 11),
  ...over,
});

afterEach(() => vi.unstubAllGlobals());

describe('decodeImageData', () => {
  it('decodes base64, bare or as a data: URL, line breaks and all', () => {
    expect(decodeImageData(base64(png()))).toEqual(png());
    expect(decodeImageData(`data:image/png;base64,${base64(png())}`)).toEqual(png());
    const lines = base64(png()).replace(/(.{8})/g, '$1\n');
    expect(decodeImageData(lines)).toEqual(png());
  });

  it('uses the runtime’s own decoder when it has one', () => {
    const fromBase64 = vi.fn(() => new Uint8Array([1]));
    vi.stubGlobal('Uint8Array', Object.assign(class extends Uint8Array {}, { fromBase64 }));
    expect(decodeImageData('AQ==')).toEqual(new Uint8Array([1]));
    expect(fromBase64).toHaveBeenCalledWith('AQ==');
  });

  it('takes an SVG as its own text, or as the data: URL a page writes', () => {
    const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
    expect(text(decodeImageData('\n <svg/>\n'))).toBe('<svg/>');
    expect(text(decodeImageData('data:image/svg+xml,%3Csvg/%3E'))).toBe('<svg/>');
    expect(text(decodeImageData('data:image/svg+xml;utf8,<svg width="50%"/>'))).toBe(
      '<svg width="50%"/>',
    );
    expect(text(decodeImageData(`data:image/svg+xml;base64,${btoa('<svg/>')}`))).toBe('<svg/>');
  });

  it('refuses a data: URL that is not base64, and text that is not base64', async () => {
    expect((await refusalOf(() => decodeImageData('data:image/png,%89PNG'))).code).toBe(
      'invalid_data',
    );
    const bad = await refusalOf(() => decodeImageData('not*base64!'));
    expect(bad.message).toBe('data is not valid base64.');
  });

  it('leaves the cap to the decoded bytes, so line breaks never count against it', async () => {
    const tooBig = decodeImageData('A'.repeat(Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 8));
    const refused = await refusalOf(() => prepareImage(tooBig, null));
    expect(refused).toMatchObject({ status: 413, code: 'file_too_large' });
    expect(refused.message).toBe('That picture is 10.0 MB; the gallery takes files up to 10 MB.');
    // Long only for its line breaks: decoded, it fits.
    const wrapped = `${base64(png())}${'\n'.repeat(Math.ceil(MAX_IMAGE_BYTES / 3) * 4)}`;
    expect(decodeImageData(wrapped)).toEqual(png());
  });
});

describe('prepareImage', () => {
  it('judges the bytes by themselves: type, size and name', () => {
    expect(prepareImage(png(1600, 900), '  Q3 chart.png ')).toEqual({
      bytes: png(1600, 900),
      contentType: 'image/png',
      width: 1600,
      height: 900,
      name: 'Q3 chart.png',
    });
    expect(prepareImage(png(), '   ').name).toBeNull();
    expect(prepareImage(png(), null).name).toBeNull();
    expect(prepareImage(png(), 'x'.repeat(300)).name).toHaveLength(200);
  });

  it('refuses an empty file and one over the cap', async () => {
    expect((await refusalOf(() => prepareImage(new Uint8Array(0), null))).code).toBe('empty_file');
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    big.set(png());
    expect(await refusalOf(() => prepareImage(big, null))).toMatchObject({
      status: 413,
      message: 'That picture is 10.0 MB; the gallery takes files up to 10 MB.',
    });
  });

  it('never unpacks a compressed file (svgz)', async () => {
    const refused = await refusalOf(() => prepareImage(new Uint8Array([0x1f, 0x8b, 8, 0]), null));
    expect(refused.code).toBe('compressed_file');
    expect(refused.message).toContain('.svgz');
  });

  it('refuses SVG by name, and anything else that is not a picture it takes', async () => {
    const svg = new TextEncoder().encode('\uFEFF  <?xml version="1.0"?><svg onload="x()"/>');
    const refused = await refusalOf(() => prepareImage(svg, 'logo.svg'));
    expect(refused).toMatchObject({ status: 415, code: 'unsupported_type' });
    expect(refused.message).toMatch(/^That is SVG or other markup/);
    expect(refused.hint).toBe('render the SVG to a PNG first');
    const pdf = new TextEncoder().encode('%PDF-1.7 and the rest of it');
    const other = await refusalOf(() => prepareImage(pdf, null));
    expect(other.message).toBe(
      'That is not a picture the gallery takes: it takes PNG, JPEG, WebP or GIF (image/png, image/jpeg, image/webp, image/gif).',
    );
  });

  it('refuses a picture whose header gives no size', async () => {
    const refused = await refusalOf(() => prepareImage(png(0, 0), null));
    expect(refused).toMatchObject({ code: 'unreadable_image' });
    expect(refused.message).toBe('That PNG has no size its header gives, so it looks damaged.');
  });
});

describe('nameFromUrl', () => {
  it('takes the last path segment, decoded when it decodes', () => {
    expect(nameFromUrl('https://a.example.com/img/Q3%20chart.png?x=1')).toBe('Q3 chart.png');
    expect(nameFromUrl('https://a.example.com/img/100%.png')).toBe('100%.png');
    expect(nameFromUrl('https://a.example.com/')).toBeNull();
  });
});

describe('fetchImageUrl', () => {
  const resolve = async () => ['93.184.216.34'];

  it('fetches through the public fetch, asking for the formats the gallery takes', async () => {
    const seen: Request[] = [];
    const got = await fetchImageUrl('https://a.example.com/a.png', {
      resolve,
      fetch: async (request) => {
        seen.push(request);
        return new Response(png());
      },
    });
    expect(got).toEqual({ bytes: png(), url: 'https://a.example.com/a.png' });
    expect(seen[0]!.headers.get('Accept')).toBe('image/png, image/jpeg, image/webp, image/gif');
  });

  it('words each refusal, with the status when there is one', async () => {
    expect(
      await refusalOf(() => fetchImageUrl('https://169.254.169.254/latest', { resolve })),
    ).toMatchObject({
      status: 400,
      code: 'url_private_address',
      message:
        'The URL "https://169.254.169.254/latest" points at a private, loopback, link-local or internal address, which the server never fetches.',
    });
    const missing = await refusalOf(() =>
      fetchImageUrl('https://a.example.com/gone.png', {
        resolve,
        fetch: async () => new Response('', { status: 404 }),
      }),
    );
    expect(missing.message).toBe(
      'The URL "https://a.example.com/gone.png" did not answer with the picture (404).',
    );
    const big = await refusalOf(() =>
      fetchImageUrl('https://a.example.com/big.png', {
        resolve,
        fetch: async () =>
          new Response('', { headers: { 'Content-Length': String(MAX_IMAGE_BYTES + 1) } }),
      }),
    );
    expect(big.status).toBe(413);
  });
});

describe('uploadToGallery', () => {
  const prepared: PreparedImage = {
    bytes: png(),
    contentType: 'image/png',
    width: 64,
    height: 48,
    name: 'Q3 chart.png',
  };

  it('posts the bytes as the caller, naming the tool, and answers the image as list_images lists it', async () => {
    const seen: { headers: Headers; body: Uint8Array }[] = [];
    const api = fakeApi({
      '/images': async (request: Request) => {
        seen.push({
          headers: request.headers,
          body: new Uint8Array(await request.arrayBuffer()),
        });
        return Response.json({ image: stored({ originalName: 'Q3 chart.png' }), deduped: false });
      },
    });
    expect(await uploadToGallery(api, prepared, 'mcp', WORDS)).toEqual({
      id: 'img-1',
      name: 'Q3 chart.png',
      width: 64,
      height: 48,
      size: 33,
      uploadedAt: '2026-11-11T00:00:00.000Z',
      gallery: 'My Work',
      deduped: false,
    });
    const [{ headers, body }] = seen as [(typeof seen)[number]];
    expect(headers.get('Content-Type')).toBe('image/png');
    expect(headers.get('X-Image-Width')).toBe('64');
    expect(headers.get('X-Image-Height')).toBe('48');
    expect(headers.get('X-Image-Source')).toBe('mcp');
    expect(headers.get('X-Image-Original-Name')).toBe('Q3%20chart.png');
    expect(body).toEqual(png());
  });

  it('sends no name when it has none', async () => {
    let named: string | null = 'x';
    const api = fakeApi({
      '/images': (request: Request) => {
        named = request.headers.get('X-Image-Original-Name');
        return Response.json({ image: stored(), deduped: true });
      },
    });
    expect((await uploadToGallery(api, { ...prepared, name: null }, 'cli', WORDS)).deduped).toBe(
      true,
    );
    expect(named).toBeNull();
  });

  const refusing = (status: number, body: unknown) =>
    fakeApi({
      '/images': () =>
        typeof body === 'string' ? new Response(body, { status }) : Response.json(body, { status }),
    });

  it('says how full a full gallery is, by count or by bytes, and how to make room', async () => {
    const byCount = await refusalOf(() =>
      uploadToGallery(
        refusing(403, { error: 'gallery_full', reason: 'count', limit: 100, current: 100 }),
        prepared,
        'mcp',
        WORDS,
      ),
    );
    expect(byCount).toMatchObject({ status: 403, code: 'gallery_full' });
    expect(byCount.message).toBe(
      'The image gallery is full: it holds 100 of its 100 images. Remove pictures it no longer needs with delete_image (list_images lists them), then upload again.',
    );
    const byBytes = await refusalOf(() =>
      uploadToGallery(
        refusing(403, {
          error: 'gallery_full',
          reason: 'bytes',
          limit: 104_857_600,
          current: 104_000_000,
        }),
        prepared,
        'mcp',
        WORDS,
      ),
    );
    expect(byBytes.message).toMatch(
      /^The image gallery is full: it holds 99\.2 MB of its 100\.0 MB\./,
    );
    const bare = await refusalOf(() =>
      uploadToGallery(refusing(403, { error: 'gallery_full' }), prepared, 'mcp', WORDS),
    );
    expect(bare.message).toMatch(/^The image gallery is full: it holds as much as it may\./);
    // The service's own 409, as some apis pass it on, reads the same.
    const conflict = await refusalOf(() =>
      uploadToGallery(refusing(409, { error: 'gallery_full' }), prepared, 'mcp', WORDS),
    );
    expect(conflict).toMatchObject({ status: 409, code: 'gallery_full' });
    // One place that lists and removes is named once.
    const oneDoor = await refusalOf(() =>
      uploadToGallery(refusing(403, { error: 'gallery_full' }), prepared, 'mcp', {
        list: 'the Image Gallery',
        remove: 'the Image Gallery',
      }),
    );
    expect(oneDoor.message).toBe(
      'The image gallery is full: it holds as much as it may. Remove pictures it no longer needs with the Image Gallery, then upload again.',
    );
  });

  it('says the limit the api named when it refuses a picture for a tier’s limit', async () => {
    // Pro on, an uploader on Free: the api's 413 carries the tier's limit, under this file's own 10 MB.
    const tier = await refusalOf(() =>
      uploadToGallery(
        refusing(413, {
          error: 'file_too_large',
          limitBytes: 5_000_000,
          limit: 5_000_000,
          current: 7_000_000,
          owner: 'p:user_1',
        }),
        prepared,
        'mcp',
        WORDS,
      ),
    );
    expect(tier).toMatchObject({ status: 413, code: 'file_too_large' });
    expect(tier.message).toMatch(/^That picture is .+; the gallery takes files up to 5 MB\.$/);
    // A limit only in limitBytes that is not the legacy cap is worded the same way.
    expect(refusedLimitWords(JSON.stringify({ limitBytes: 7_500_000 }))).toBe('7.5 MB');
    // Pro off: the legacy cap, in the words it always had; a body that names none keeps them too.
    for (const body of [
      { error: 'file_too_large', limitBytes: MAX_IMAGE_BYTES },
      'not json',
      'null',
      {},
      { limit: 0 },
      { limitBytes: Number.NaN },
    ]) {
      const legacy = await refusalOf(() =>
        uploadToGallery(refusing(413, body), prepared, 'mcp', WORDS),
      );
      expect(legacy.message).toMatch(/the gallery takes files up to 10 MB\.$/);
    }
  });

  it('words a file too large and images switched off, and lets anything else through', async () => {
    expect(
      (await refusalOf(() => uploadToGallery(refusing(413, {}), prepared, 'mcp', WORDS))).code,
    ).toBe('file_too_large');
    expect(
      (await refusalOf(() => uploadToGallery(refusing(503, {}), prepared, 'mcp', WORDS))).code,
    ).toBe('images_unavailable');
    await expect(
      uploadToGallery(refusing(403, { error: 'forbidden' }), prepared, 'mcp', WORDS),
    ).rejects.toThrow('api 403');
  });

  // Work Tracker 1632: every refusal after the picture passed its checks here is in words that say so, never a bare
  // "The api refused it (invalid_body)." for a valid PNG.
  describe('a refusal after the checks here', () => {
    const CHECKED = '(a PNG, 64 by 48, 29 B)';
    const refused = (status: number, body: unknown) =>
      refusalOf(() => uploadToGallery(refusing(status, body), prepared, 'mcp', WORDS));

    it('says the image store did not take the picture, which passed its checks', async () => {
      const down = await refused(503, { error: 'images_unavailable' });
      expect(down).toMatchObject({ status: 503, code: 'images_unavailable' });
      expect(down.message).toBe(
        `The image store did not take the picture ${CHECKED}: images are not available on this server right now, or its image store did not answer. The picture is not at fault: try the same call again later.`,
      );
    });

    it.each([
      [
        409,
        'upload_conflict',
        /^Another upload changed the gallery at the same moment.+same call again\.$/,
      ],
      [
        415,
        'malformed_jpeg',
        /^The image store could not read that JPEG \(a PNG, 64 by 48, 29 B\)/,
      ],
      [
        400,
        'invalid_dimensions',
        /the picture’s own header \(a PNG, 64 by 48, 29 B\)\. Export it again/,
      ],
      [415, 'unsupported_type', /though it reads as a PNG, 64 by 48, 29 B here\. Convert it/],
    ])('words the media service’s %s %s with what to do', async (status, code, words) => {
      const refusal = await refused(status, { error: code });
      expect(refusal).toMatchObject({ status, code });
      expect(refusal.message).toMatch(words);
      expect(refusal.hint).not.toBe('');
    });

    it('names any other refusal by its code and status, quoting what the api said', async () => {
      const bad = await refused(400, {
        error: 'bad_request',
        message: 'missing or invalid Content-Length',
      });
      expect(bad).toMatchObject({ status: 400, code: 'bad_request' });
      expect(bad.message).toBe(
        `The server refused the upload (bad_request, HTTP 400): "missing or invalid Content-Length", after the picture passed every check here ${CHECKED}, so the picture is not at fault. Make the same call again; if it is refused again, tell the person the image gallery is not taking uploads, naming this code.`,
      );
      // The code the report showed: named with its status, never alone.
      const old = await refused(400, { error: 'invalid_body' });
      expect(old.message).toMatch(
        /^The server refused the upload \(invalid_body, HTTP 400\), after/,
      );
      // A body that names no code, or a message that is blank, or a body that is not JSON.
      expect((await refused(405, '<html>405</html>')).code).toBe('http_405');
      expect((await refused(422, { error: 'x', message: '  ' })).message).toMatch(
        /^The server refused the upload \(x, HTTP 422\), after/,
      );
      expect((await refused(400, 'null')).code).toBe('http_400');
      const long = await refused(400, { error: 'x', message: 'y'.repeat(500) });
      expect(long.message).toContain(`"${'y'.repeat(200)}"`);
      expect(long.message).not.toContain('y'.repeat(201));
    });

    it('lets a request that never completed through as it failed', async () => {
      const unreachable = fakeApi({
        '/images': () => {
          throw new TypeError('network down');
        },
      });
      await expect(uploadToGallery(unreachable, prepared, 'mcp', WORDS)).rejects.toThrow(
        'network down',
      );
    });

    it('leaves a refusal each product words, and a failure, to the caller', async () => {
      for (const status of [401, 403, 404, 410, 429, 500, 502]) {
        await expect(
          uploadToGallery(refusing(status, { error: 'whatever' }), prepared, 'mcp', WORDS),
        ).rejects.toThrow(`api ${status}`);
      }
    });
  });
});

describe('addImage', () => {
  const answering = (requests: Request[] = []) =>
    fakeApi({
      '/images': (request: Request) => {
        requests.push(request);
        return Response.json({
          image: stored({
            originalName: request.headers.get('X-Image-Original-Name') ?? undefined,
          }),
          deduped: false,
        });
      },
    });

  it('has an SVG drawn, sends the PNG and passes on what was said of it', async () => {
    const requests: Request[] = [];
    const svg = vi.fn(async () => ({ png: png(), notes: ['Drawn.', 'Left out: a script.'] }));
    const options = { source: 'mcp', words: WORDS, svg } as const;
    const from = { data: '<svg/>', name: 'Logo.SVG', size: 64 };
    const stored = await addImage(answering(requests), from, options);
    expect(svg).toHaveBeenCalledWith(new TextEncoder().encode('<svg/>'), 64);
    expect(stored.note).toBe('Drawn. Left out: a script.');
    expect(requests[0]!.headers.get('Content-Type')).toBe('image/png');
    expect(requests[0]!.headers.get('X-Image-Original-Name')).toBe('Logo.png');
    await addImage(answering(requests), { data: '<svg/>' }, options);
    expect(requests[1]!.headers.get('X-Image-Original-Name')).toBeNull();
    // A picture that is not one goes as it is, and says a size did nothing.
    const plain = await addImage(answering(requests), { data: base64(png()), size: 64 }, options);
    expect(plain.note).toContain('only for an SVG');
    expect(svg).toHaveBeenCalledTimes(2);
  });

  it('asks an address for an SVG too only when one can be drawn', async () => {
    const accepts: (string | null)[] = [];
    const fetchOptions = {
      resolve: async () => ['93.184.216.34'],
      fetch: async (request: Request) => {
        accepts.push(request.headers.get('Accept'));
        return new Response('<svg/>');
      },
    };
    const url = 'https://example.com/logo.svg';
    const options = { source: 'mcp', words: WORDS, fetch: fetchOptions } as const;
    const requests: Request[] = [];
    const svg = async () => ({ png: png(), notes: [] });
    await addImage(answering(requests), { url }, { ...options, svg });
    expect(requests[0]!.headers.get('X-Image-Original-Name')).toBe('logo.png');
    const refused = await refusalOf(() => addImage(answering(requests), { url }, options));
    expect(refused.code).toBe('unsupported_type');
    expect(accepts.map((a) => a?.includes('svg'))).toEqual([true, false]);
  });

  it('uploads base64 data, named as given', async () => {
    const requests: Request[] = [];
    const got = await addImage(
      answering(requests),
      { data: base64(png()), name: 'Logo.png' },
      { source: 'mcp', words: WORDS },
    );
    expect(got.id).toBe('img-1');
    expect(requests[0]!.headers.get('X-Image-Original-Name')).toBe('Logo.png');
    await addImage(answering(requests), { data: base64(png()) }, { source: 'mcp', words: WORDS });
    expect(requests[1]!.headers.has('X-Image-Original-Name')).toBe(false);
  });

  it('uploads bytes already read', async () => {
    const got = await addImage(
      answering(),
      { bytes: png(), name: 'from-disk.png' },
      { source: 'cli', words: WORDS },
    );
    expect(got.name).toBe('from-disk.png');
  });

  it('uploads through another route when given one, whatever the picture comes as', async () => {
    const paths: string[] = [];
    const api = fakeApi({
      '/images?p=plan-1': (request: Request) => {
        paths.push(new URL(request.url).search);
        return Response.json({ image: stored(), deduped: false });
      },
    });
    const options = { source: 'mcp' as const, words: WORDS, path: '/images?p=plan-1' };
    await addImage(api, { data: base64(png()) }, options);
    await addImage(api, { bytes: png(), name: 'a.png' }, options);
    await addImage(
      api,
      { url: 'https://a.example.com/b.png' },
      {
        ...options,
        fetch: { resolve: async () => ['93.184.216.34'], fetch: async () => new Response(png()) },
      },
    );
    expect(paths).toEqual(['?p=plan-1', '?p=plan-1', '?p=plan-1']);
  });

  it('fetches a URL, named by its file, as itself', async () => {
    const fetched: Request[] = [];
    const requests: Request[] = [];
    const got = await addImage(
      answering(requests),
      { url: 'https://a.example.com/charts/revenue.png' },
      {
        source: 'mcp',
        words: WORDS,
        fetch: {
          resolve: async () => ['93.184.216.34'],
          fetch: async (request) => {
            fetched.push(request);
            return new Response(png());
          },
        },
      },
    );
    expect(got.name).toBe('revenue.png');
    expect(fetched[0]!.headers.get('User-Agent')).toBe(IMAGE_FETCH_USER_AGENT);
    expect(requests[0]!.headers.get('X-Image-Source')).toBe('mcp');
  });

  it('takes data or a url, one of the two', async () => {
    const api = answering();
    for (const from of [{}, { data: 'AA==', url: 'https://a.example.com/a.png' }]) {
      expect(
        (await refusalOf(() => addImage(api, from, { source: 'mcp', words: WORDS }))).code,
      ).toBe('invalid_input');
    }
  });
});
