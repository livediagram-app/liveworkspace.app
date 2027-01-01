// The image tools and a space's gallery (liveworkspace/docs/specs/021-mcp/mcp.md "Whose gallery a picture is in", Work
// Tracker 2141), run by each product's image-spaces.test.ts: which gallery each tool asks the api for, by a member, an
// admin and someone outside the space.
import { describe, expect, it } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '../env';
import type { ToolSuiteFacts } from './tool-words';

export function describeImageSpaces({
  registerTools,
  noun,
  placesImages,
}: Omit<ToolSuiteFacts, 'collection'> & {
  // Whether its tools take elements, which can place a picture.
  placesImages: boolean;
}): void {
  const idKey = `${noun}Id`;

  // The image tools and a space's gallery (liveworkspace/docs/specs/021-mcp/mcp.md "Whose gallery a picture is in", Work
  // Tracker 2141): which gallery each tool asks the api for, by a member, an admin and someone outside the space.

  type Result = { isError?: boolean; content: { text?: string }[] };
  type Handler = (args: unknown, extra: unknown) => Promise<Result>;

  const PNG =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const picture = (id: string) => ({
    id,
    contentType: 'image/png',
    byteSize: 9,
    width: 1,
    height: 1,
    originalName: `${id}.png`,
    createdAt: 1,
  });
  const SPACE = { id: 't1', name: 'Projects' };

  function harness(who: 'member' | 'admin' | 'outsider') {
    const calls: string[] = [];
    const handlers = new Map<string, Handler>();
    const server = {
      registerTool: (name: string, _config: unknown, handler: Handler) =>
        handlers.set(name, handler),
    } as unknown as McpServer;
    const inside = who !== 'outsider';
    const env = {
      API: {
        fetch: async (request: Request) => {
          const { pathname, search, searchParams } = new URL(request.url);
          if (pathname.endsWith('/events')) return new Response(null, { status: 204 });
          calls.push(`${request.method} ${pathname}${search}`);
          if (pathname === '/api/images/usage') return Response.json({ usage: {} });
          if (pathname === '/api/images/ours') return Response.json({ ok: true });
          if (pathname !== '/api/images')
            return Response.json({ error: 'not_found' }, { status: 404 });
          const forFile = inside && searchParams.has('d');
          if (request.method === 'POST')
            return Response.json({
              image: picture('new'),
              deduped: false,
              ...(forFile ? { team: SPACE } : {}),
            });
          if (searchParams.has('team'))
            return inside
              ? Response.json({
                  images: [picture('ours')],
                  space: { ...SPACE, admin: who === 'admin' },
                })
              : Response.json({ error: 'not_found' }, { status: 404 });
          return Response.json({
            images: [picture('mine')],
            ...(forFile ? { team: { ...SPACE, images: [picture('ours')] } } : {}),
          });
        },
      },
    } as unknown as Env;
    registerTools(server, env);
    const call = (name: string, args: unknown) =>
      handlers.get(name)!(args, { authInfo: { token: 'user-token' } });
    return { calls, call };
  }
  const answer = (result: Result) => JSON.parse(result.content[0]!.text!) as Record<string, never>;

  describe("the image tools and a space's gallery", () => {
    it("list a file's space's pictures with the person's own, each saying where it is", async () => {
      const { calls, call } = harness('member');
      const { images } = answer(await call('list_images', { [idKey]: 'f1' })) as unknown as {
        images: { id: string; gallery: string; teamId?: string }[];
      };
      expect(images.map((i) => [i.id, i.gallery, i.teamId])).toEqual([
        ['ours', 'Projects', 't1'],
        ['mine', 'My Work', undefined],
      ]);
      await call('list_images', { teamId: 't1' });
      expect(calls).toEqual(['GET /api/images?d=f1', 'GET /api/images?team=t1']);
    });

    it('upload for a file, saying where the picture went', async () => {
      const { calls, call } = harness('member');
      expect(answer(await call('upload_image', { data: PNG, [idKey]: 'f1' }))).toMatchObject({
        gallery: 'Projects',
        teamId: 't1',
      });
      expect(answer(await call('upload_image', { data: PNG }))).toMatchObject({
        gallery: 'My Work',
      });
      expect(calls).toEqual(['POST /api/images?d=f1', 'POST /api/images']);
    });

    it("delete a space's picture for its admin alone", async () => {
      const member = harness('member');
      const refused = await member.call('delete_image', { imageIds: ['ours'], [idKey]: 'f1' });
      expect(refused.isError).toBe(true);
      expect(refused.content[0]!.text).toContain('Only an admin of Projects');
      expect(member.calls.some((c) => c.startsWith('DELETE'))).toBe(false);
      const admin = harness('admin');
      const gone = await admin.call('delete_image', { imageIds: ['ours'], teamId: 't1' });
      expect(answer(gone)).toMatchObject({ deleted: 1 });
      expect(admin.calls).toContain('DELETE /api/images/ours?team=t1');
    });

    it('give someone outside the space nothing of it', async () => {
      const { call } = harness('outsider');
      const listed = answer(await call('list_images', { [idKey]: 'f1' })) as unknown as {
        images: { id: string }[];
      };
      expect(listed.images.map((i) => i.id)).toEqual(['mine']);
      for (const [tool, args] of [
        ['list_images', { teamId: 't1' }],
        ['delete_image', { teamId: 't1', imageIds: ['ours'], force: true }],
      ] as const) {
        const result = await call(tool, args);
        expect(result.isError).toBe(true);
        expect(result.content[0]!.text).toContain('No such space');
      }
    });

    if (placesImages)
      it("lets a tool place one in that space's file, and names one of neither gallery", async () => {
        const { calls, call } = harness('member');
        const add = (imageId: string) =>
          call('add_tab', {
            [idKey]: 'f1',
            name: 'Page',
            elements: [{ id: 'hero', type: 'image', x: 0, y: 0, width: 64, height: 40, imageId }],
          });
        // The write itself fails in this harness: what matters is that it was reached.
        await add('ours').catch(() => undefined);
        expect(calls[0]).toBe('GET /api/images?d=f1');
        expect(calls.length).toBeGreaterThan(1);
        const refused = await add('elsewhere');
        expect(refused.isError).toBe(true);
        expect(refused.content[0]!.text).toContain('imageId "elsewhere"');
      });
  });
}
