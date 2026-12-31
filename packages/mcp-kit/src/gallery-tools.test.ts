import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '@liveworkspace/api-client';
import { fixture } from '@liveworkspace/agent-pictures/testing/pictures';
import { createGalleryHandlers } from './gallery-tools';
import { previewFonts } from './preview-fonts';

// The gallery's tools as every app's MCP runs them (liveworkspace/docs/specs/021-mcp/mcp.md "Contact sheets", "An SVG
// logo"), drawn by the real renderer. What each app hands in is each app's own image-tools.test.ts's to check.

vi.mock(
  '@liveworkspace/agent-pictures/worker',
  () => import('@liveworkspace/agent-pictures/testing/node-worker'),
);
vi.mock('./preview-fonts', () => ({ PREVIEW_FONTS_MAX: 4, previewFonts: vi.fn(async () => []) }));

const image = (id: string) => ({
  id,
  contentType: 'image/png',
  byteSize: 9,
  width: 1,
  height: 1,
  originalName: `${id}.png`,
  createdAt: 1,
});

function harness(count: number, answer: (path: string) => Response) {
  const calls: string[] = [];
  const sent: Uint8Array[] = [];
  const handlers = createGalleryHandlers<object>({
    product: 'livetest',
    fonts: [
      { id: 'inter', google: 'Inter:wght@400' },
      { id: 'open', google: 'Open+Sans:wght@400;700' },
    ],
    clientFor: () =>
      createApiClient({
        baseUrl: 'https://api.test',
        headers: () => ({}),
        fetch: async (request) => {
          const { pathname } = new URL(request.url);
          calls.push(`${request.method} ${pathname}`);
          if (request.method === 'POST') {
            sent.push(new Uint8Array(await request.arrayBuffer()));
            return Response.json({ image: image('new'), deduped: false });
          }
          if (pathname === '/images')
            return count < 0
              ? Response.json({ error: 'images_unavailable' }, { status: 503 })
              : Response.json({ images: Array.from({ length: count }, (_, i) => image(`p${i}`)) });
          return answer(pathname);
        },
      }),
  });
  return { calls, sent, handlers };
}
const list = (h: ReturnType<typeof harness>, image = true) =>
  h.handlers.list({}, 'tok', {}, { image, limit: 30 });

describe('the contact sheet', () => {
  it('reads and draws the first twelve listed alone, one after another', async () => {
    let open = 0;
    const h = harness(14, () => {
      expect(++open).toBe(1);
      return new Response(
        new ReadableStream({
          pull: (c) => {
            c.enqueue(fixture('grey.png'));
            c.close();
            open--;
          },
        }),
      );
    });
    const result = await list(h);
    expect(h.calls.slice(1)).toEqual(Array.from({ length: 12 }, (_, i) => `GET /images/p${i}`));
    expect(result.content.map((c) => c.type)).toEqual(['text', 'image']);
    expect(result.structuredContent).toMatchObject({ more: 0 });
  });

  it('names those it could not draw, by their place in the list', async () => {
    const h = harness(3, (path) =>
      path.endsWith('p1')
        ? new Response(null, { status: 404 })
        : new Response(path.endsWith('p2') ? 'not a picture' : fixture('grey.png').slice().buffer),
    );
    expect((await list(h)).content[1]).toEqual({
      type: 'text',
      text: 'Not drawn on the sheet: 2 (its file could not be read), 3 (its file is damaged, or in a form that is not drawn here).',
    });
  });

  it('draws none when none was asked for, or there is nothing to show', async () => {
    const h = harness(2, () => new Response());
    expect((await list(h, false)).content).toHaveLength(1);
    expect((await list(harness(0, () => new Response()))).content).toHaveLength(1);
    expect(h.calls).toEqual(['GET /images']);
  });

  it('says so when the server keeps no images', async () => {
    const h = harness(-1, () => new Response());
    expect(await list(h)).toMatchObject({
      isError: true,
      content: [
        { text: 'Images are not available on this livetest server (it has no image storage).' },
      ],
    });
  });

  it('passes on any other failure of the api', async () => {
    const failing = createGalleryHandlers<object>({
      product: 'livetest',
      fonts: [],
      clientFor: () =>
        createApiClient({
          baseUrl: 'https://api.test',
          headers: () => ({}),
          fetch: async () => new Response(null, { status: 500 }),
        }),
    });
    await expect(failing.list({}, 'tok', {}, {})).rejects.toMatchObject({ status: 500 });
  });
});

describe('an SVG', () => {
  const upload = (h: ReturnType<typeof harness>, data: string, size?: number) =>
    h.handlers.upload({}, 'tok', { data, size }, undefined);
  const text = (family: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 40"><text y="30" font-size="30" font-family="${family}">Logo</text></svg>`;

  it('is sent on as a PNG, its text in the app’s own font when it has it', async () => {
    const h = harness(0, () => new Response());
    vi.mocked(previewFonts).mockResolvedValueOnce([new Uint8Array(8)]);
    const held = await upload(h, text('open sans, serif'));
    expect(previewFonts).toHaveBeenCalledWith(
      ['open'],
      [{ id: 'open', google: 'Open+Sans:wght@400;700' }],
    );
    expect(held.structuredContent?.note).toBe('Drawn from the SVG as a PNG of 1024 x 455 pixels.');
    expect(Array.from(h.sent[0]!.subarray(1, 4))).toEqual([0x50, 0x4e, 0x47]);
    // One the app has not got, or could not fetch, is Inter, and is said to be.
    for (const family of ['Open Sans', 'Futura'])
      expect((await upload(h, text(family))).structuredContent?.note).toContain(`set in ${family}`);
  });

  it('is refused in words when it can’t be drawn, as too large when it is', async () => {
    const h = harness(0, () => new Response());
    await expect(upload(h, '<html></html>')).rejects.toMatchObject({
      status: 415,
      code: 'svg_not_svg',
    });
    const large = `<svg><!--${'x'.repeat(2 * 1024 * 1024)}--></svg>`;
    await expect(upload(h, large)).rejects.toMatchObject({ status: 413, code: 'svg_too_large' });
    expect(h.calls).toEqual([]);
  });
});

describe('delete_image', () => {
  it('removes from the gallery named', async () => {
    const h = harness(1, () => Response.json({ usage: {}, ok: true }));
    const result = await h.handlers.remove({}, 'tok', {}, { imageIds: ['p0'] });
    expect(result.structuredContent).toMatchObject({ deleted: 1 });
    expect(h.calls).toContain('DELETE /images/p0');
  });
});
