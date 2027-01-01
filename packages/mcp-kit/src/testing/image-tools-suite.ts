// list_images, upload_image, delete_image and the imageId check on a write (each product's
// docs/specs/015-api/mcp-server.md §4.5b to §4.5d), run by its image-tools.test.ts. The caller mocks what draws pictures,
// since vi.mock is per file: `@liveworkspace/agent-pictures/worker` and, where it draws tabs, `@liveworkspace/mcp-kit/render`.
import { describe, expect, it } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '../env';
import type { ToolSuiteFacts } from './tool-words';

export type ImageToolFacts<Pixels extends { width: number; height: number }> = ToolSuiteFacts & {
  // The words of a server that keeps no images.
  imagesUnavailable: string;
  // `@liveworkspace/agent-pictures/testing/pictures`, which the product's MCP already has.
  pictures: {
    fixture: (name: string) => Uint8Array;
    pixelsOf: (bytes: Uint8Array) => Promise<Pixels>;
    quartersOf: (pixels: Pixels, box: [number, number, number, number]) => string[];
  };
  // Whether its tools take elements, which can place a picture.
  placesImages: boolean;
};

export function describeImageTools<Pixels extends { width: number; height: number }>({
  registerTools,
  noun,
  collection,
  imagesUnavailable: IMAGES_UNAVAILABLE,
  pictures: { fixture, pixelsOf, quartersOf },
  placesImages,
}: ImageToolFacts<Pixels>): void {
  const idKey = `${noun}Id`;

  const app = 'livediagram';
  // list_images and the imageId check (docs/specs/015-api/mcp-server.md §4.5b, docs/specs/009-elements/images.md
  // "Agents").

  type Handler = (args: unknown, extra: unknown) => Promise<unknown>;
  type Result = { isError?: boolean; content: { type: string; text?: string; data?: string }[] };

  // A 1x1 transparent PNG, the bytes an image read answers.
  const PNG = Uint8Array.from(
    atob(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    ),
    (c) => c.charCodeAt(0),
  );

  const GALLERY = {
    images: [
      {
        id: 'shot-1',
        contentType: 'image/png',
        byteSize: 2048,
        width: 1280,
        height: 800,
        originalName: 'Screenshot dashboard.png',
        createdAt: 2,
      },
      {
        id: 'shot-2',
        contentType: 'image/png',
        byteSize: 4096,
        width: 800,
        height: 600,
        originalName: 'Logo.png',
        createdAt: 1,
      },
    ],
  };

  // A picture someone else uploaded, already on the tab.
  const TEAMMATES = {
    id: 'photo',
    type: 'image',
    x: 0,
    y: 0,
    width: 640,
    height: 400,
    imageId: 'teammates',
  };

  function harness(images: 'ok' | 'none' = 'ok') {
    const calls: string[] = [];
    const handlers = new Map<string, Handler>();
    const server = {
      registerTool: (name: string, _config: unknown, handler: Handler) =>
        handlers.set(name, handler),
    } as unknown as McpServer;
    const env = {
      API: {
        fetch: async (request: Request) => {
          const url = new URL(request.url);
          if (url.pathname.endsWith('/events')) return new Response(null, { status: 204 });
          calls.push(`${request.method} ${url.pathname}`);
          if (url.pathname === '/api/images')
            return images === 'ok'
              ? Response.json(GALLERY)
              : Response.json({ error: 'images_unavailable' }, { status: 503 });
          if (url.pathname.startsWith('/api/images/'))
            return new Response(
              fixture(url.pathname.endsWith('shot-1') ? 'large.webp' : 'large.png').slice().buffer,
            );
          // The item and its one tab, which holds a teammate's picture.
          if (request.method === 'GET' && url.pathname === `/api/${collection}/d1`)
            return Response.json({
              [noun]: { id: 'd1', name: 'Doc', tabs: [{ id: 't1', name: 'Page' }] },
            });
          if (request.method === 'GET' && url.pathname === `/api/${collection}/d1/tabs/t1`)
            return Response.json({
              tab: { id: 't1', name: 'Page', rev: 4, elements: [TEAMMATES] },
            });
          // Anything else stops the handler at its first write: the check under test has already run by then.
          return Response.json({ error: 'not in this test' }, { status: 500 });
        },
      },
    } as unknown as Env;
    registerTools(server, env);
    const call = (name: string, args: unknown) =>
      handlers.get(name)!(args, { authInfo: { token: 'tok_test' } }) as Promise<Result>;
    return { calls, call };
  }

  const json = (r: Result) => JSON.parse(r.content[0]!.text!) as unknown;

  describe('list_images', () => {
    it('lists the caller’s gallery newest first, filtered by name', async () => {
      const { calls, call } = harness();
      const result = await call('list_images', { query: 'screenshot' });
      expect(calls).toEqual(['GET /api/images']);
      expect(json(result)).toEqual({
        images: [
          {
            id: 'shot-1',
            name: 'Screenshot dashboard.png',
            width: 1280,
            height: 800,
            size: 2048,
            uploadedAt: '1970-01-01T00:00:00.002Z',
            gallery: 'My Work',
          },
        ],
        more: 0,
      });
      expect(result.content.some((c) => c.type === 'image')).toBe(false);
    });

    // The whole gallery on one sheet, in cells of its own: never a page of this app, which cut most of it off
    // (Work Tracker 2136).
    it('attaches a contact sheet of every listed picture, whatever its size', async () => {
      const { calls, call } = harness();
      const result = await call('list_images', { image: true });
      expect(calls).toContain('GET /api/images/shot-1');
      expect(calls).toContain('GET /api/images/shot-2');
      const sheet = result.content.at(-1)!;
      expect(sheet).toMatchObject({ type: 'image', mimeType: 'image/png' });
      const pixels = await pixelsOf(Uint8Array.from(atob(sheet.data!), (c) => c.charCodeAt(0)));
      // Two cells side by side, each showing its picture's four blocks.
      expect([pixels.width, pixels.height]).toEqual([712, 298]);
      for (const left of [104, 448])
        expect(quartersOf(pixels, [left, 34, 160, 200])).toEqual(['red', 'green', 'blue', 'white']);
      expect(result.content).toHaveLength(2);
    });

    it('says so when the server keeps no images', async () => {
      const { call } = harness('none');
      const result = await call('list_images', {});
      expect(result.isError).toBe(true);
      expect(result.content[0]!.text).toContain(IMAGES_UNAVAILABLE);
    });
  });

  // upload_image and delete_image (docs/specs/015-api/mcp-server.md §4.5c, §4.5d): wired to the caller's own api, as
  // they are; a refusal answers as a tool error in words.
  function galleryHarness(refusal?: () => Response) {
    const calls: { method: string; path: string; headers: Headers; bytes: number }[] = [];
    const handlers = new Map<string, Handler>();
    const server = {
      registerTool: (name: string, _config: unknown, handler: Handler) =>
        handlers.set(name, handler),
    } as unknown as McpServer;
    const env = {
      API: {
        fetch: async (request: Request) => {
          const url = new URL(request.url);
          if (url.pathname.endsWith('/events')) return new Response(null, { status: 204 });
          const body = await request.arrayBuffer();
          calls.push({
            method: request.method,
            path: url.pathname,
            headers: request.headers,
            bytes: body.byteLength,
          });
          if (url.pathname === '/api/images' && request.method === 'POST') {
            if (refusal) return refusal();
            const image = { ...GALLERY.images[0]!, id: 'new-1', originalName: 'Chart.png' };
            return Response.json({ image, deduped: false });
          }
          if (url.pathname === '/api/images') return Response.json(GALLERY);
          if (url.pathname === '/api/images/usage') {
            return Response.json({
              usage: { 'shot-1': [{ id: 'item-1', name: 'Launch plan', app: app }] },
            });
          }
          if (request.method === 'DELETE') return Response.json({ ok: true });
          return Response.json({ error: 'not in this test' }, { status: 500 });
        },
      },
    } as unknown as Env;
    registerTools(server, env);
    const call = (name: string, args: unknown) =>
      handlers.get(name)!(args, { authInfo: { token: 'tok_test' } }) as Promise<
        Result & { structuredContent?: Record<string, unknown> }
      >;
    return { calls, call };
  }

  const PNG_BASE64 = btoa(String.fromCharCode(...PNG));

  describe('upload_image', () => {
    it('uploads base64 bytes as the caller, marked as the MCP’s, and answers the new image', async () => {
      const { calls, call } = galleryHarness();
      const result = await call('upload_image', { data: PNG_BASE64, name: 'Chart.png' });
      expect(result.isError).toBeUndefined();
      expect(result.structuredContent).toMatchObject({
        id: 'new-1',
        name: 'Chart.png',
        deduped: false,
      });
      const [post] = calls;
      expect(post).toMatchObject({ method: 'POST', path: '/api/images', bytes: PNG.byteLength });
      expect(post!.headers.get('Authorization')).toBe('Bearer tok_test');
      expect(post!.headers.get('X-Image-Source')).toBe('mcp');
      expect(post!.headers.get('X-Image-Width')).toBe('1');
    });

    it('stores an SVG as the PNG it draws, at the size asked for, and says what it left out', async () => {
      const { calls, call } = galleryHarness();
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 1" onload="alert(1)"><path d="M0 0h1v1z"/></svg>';
      const result = await call('upload_image', { data: svg, name: 'Logo.svg', size: 64 });
      expect(result.isError).toBeUndefined();
      expect(result.structuredContent?.note).toBe(
        'Drawn from the SVG as a PNG of 64 x 32 pixels. Left out of the drawing: a script.',
      );
      const [post] = calls;
      expect(post!.headers.get('Content-Type')).toBe('image/png');
      expect(post!.headers.get('X-Image-Width')).toBe('64');
      expect(post!.headers.get('X-Image-Height')).toBe('32');
      expect(decodeURIComponent(post!.headers.get('X-Image-Original-Name')!)).toBe('Logo.png');
    });

    it('refuses an SVG that can’t be drawn and a private URL in words, sending nothing', async () => {
      const { calls, call } = galleryHarness();
      const svg = await call('upload_image', { data: btoa('<svg onload="alert(1)"/>') });
      expect(svg.isError).toBe(true);
      expect(svg.content[0]!.text).toContain('it states no size, and draws nothing');
      const inward = await call('upload_image', {
        url: 'https://169.254.169.254/latest/meta-data',
      });
      expect(inward.isError).toBe(true);
      expect(inward.content[0]!.text).toContain(
        'private, loopback, link-local or internal address',
      );
      expect(calls).toEqual([]);
    });

    it('says the image store did not take a valid picture, and names any other refusal with its status', async () => {
      const down = galleryHarness(() =>
        Response.json({ error: 'images_unavailable' }, { status: 503 }),
      );
      const unavailable = await down.call('upload_image', { data: PNG_BASE64 });
      expect(unavailable.isError).toBe(true);
      expect(unavailable.content[0]!.text).toMatch(
        /^The image store did not take the picture \(a PNG, 1 by 1, \d+ B\).+The picture is not at fault/,
      );
      const odd = galleryHarness(() => Response.json({ error: 'invalid_body' }, { status: 405 }));
      const refused = await odd.call('upload_image', { data: PNG_BASE64 });
      expect(refused.isError).toBe(true);
      expect(refused.content[0]!.text).toMatch(
        /^The server refused the upload \(invalid_body, HTTP 405\), after the picture passed every check here/,
      );
    });
  });

  describe('delete_image', () => {
    it('removes an unused picture, keeps a placed one, and says where it is used', async () => {
      const { calls, call } = galleryHarness();
      const result = await call('delete_image', { imageIds: ['shot-1', 'shot-2', 'not-mine'] });
      expect(result.structuredContent).toEqual({
        results: [
          {
            id: 'shot-1',
            outcome: 'in_use',
            name: 'Screenshot dashboard.png',
            usedIn: [{ id: 'item-1', name: 'Launch plan', app: app }],
          },
          { id: 'shot-2', outcome: 'deleted', name: 'Logo.png' },
          { id: 'not-mine', outcome: 'not_found' },
        ],
        deleted: 1,
        kept: 2,
      });
      expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.path)).toEqual([
        '/api/images/shot-2',
      ]);
    });

    it('removes a placed picture when forced', async () => {
      const { calls, call } = galleryHarness();
      const result = await call('delete_image', { imageIds: ['shot-1'], force: true });
      expect(result.structuredContent).toMatchObject({ deleted: 1, kept: 0 });
      expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.path)).toEqual([
        '/api/images/shot-1',
      ]);
    });
  });

  // Only where a tool takes elements can one place a picture.
  if (!placesImages) return;

  describe('the imageId check on writes', () => {
    const page = (imageId: string | null) => ({
      name: 'Doc',
      tabs: [
        {
          name: 'Page',
          elements: [{ id: 'hero', type: 'image', x: 0, y: 0, width: 640, height: 400, imageId }],
        },
      ],
    });

    it('refuses a picture the gallery does not hold, before writing anything', async () => {
      const { calls, call } = harness();
      const result = await call(`create_${noun}`, page('someone-elses'));
      expect(result.isError).toBe(true);
      expect(result.content[0]!.text).toContain(
        'imageId "someone-elses" on element "hero" is not in your image gallery',
      );
      expect(calls).toEqual(['GET /api/images']);
    });

    it('lets a gallery picture through to the write', async () => {
      const { calls, call } = harness();
      // The write itself fails in this harness: what matters is that it was reached.
      await call(`create_${noun}`, page('shot-1')).catch(() => undefined);
      expect(calls[0]).toBe('GET /api/images');
      expect(calls.length).toBeGreaterThan(1);
    });

    it('reads no gallery when nothing places a picture', async () => {
      const { calls, call } = harness();
      await call(`create_${noun}`, page(null)).catch(() => undefined);
      expect(calls).not.toContain('GET /api/images');
    });

    it(`checks add_tab and update_${noun}’s ops too`, async () => {
      const { call } = harness();
      const added = await call('add_tab', {
        [idKey]: 'd1',
        name: 'Page',
        elements: page('nope').tabs[0]!.elements,
      });
      expect(added.content[0]!.text).toContain('imageId "nope"');
      const updated = await call(`update_${noun}`, {
        [idKey]: 'd1',
        mode: 'ops',
        ops: [{ op: 'update', elementId: 'hero', element: { imageId: 'nope' } }],
      });
      expect(updated.isError).toBe(true);
      expect(updated.content[0]!.text).toContain('imageId "nope" on element "hero"');
    });

    it('says so when the server keeps no images', async () => {
      const { call } = harness('none');
      const result = await call(`create_${noun}`, page('shot-1'));
      expect(result.content[0]!.text).toContain(IMAGES_UNAVAILABLE);
    });

    it('takes back a picture the tab already holds, whoever uploaded it', async () => {
      const { calls, call } = harness();
      // The write itself fails in this harness: what matters is that it was reached, with no gallery read for it.
      await call(`update_${noun}`, {
        [idKey]: 'd1',
        mode: 'replace',
        elements: [{ ...TEAMMATES, width: 320 }],
      }).catch(() => undefined);
      expect(calls.some((c) => c.startsWith('POST '))).toBe(true);
      expect(calls).not.toContain('GET /api/images');
      const other = await call(`update_${noun}`, {
        [idKey]: 'd1',
        mode: 'replace',
        elements: [TEAMMATES, { ...TEAMMATES, id: 'hero', imageId: 'nope' }],
      });
      expect(other.content[0]!.text).toContain('imageId "nope" on element "hero"');
    });
  });
}
