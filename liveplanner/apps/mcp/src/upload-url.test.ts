import { describe, expect, it, vi } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';

// tools.ts reaches the resvg renderer through ./image-result, which plain node cannot load (tools.test.ts).
vi.mock('./image-result', () => ({
  imageResult: () => ({ content: [{ type: 'text', text: 'stub image' }] }),
}));

import { registerTools } from './tools';

// upload_image's putUrl (docs/specs/015-api/mcp-server.md §4.5b "A file on disk", Work Tracker 1718): a URL the
// agent PUTs a file on disk to, minted by the plan's api as the caller, so no bytes pass through the call.

type Registered = { name: string; handler: (args: unknown, extra: unknown) => Promise<unknown> };
const AUTHED = { authInfo: { token: 'tok_test' } };
const MINTED = {
  path: `/api/images/upload/${'t'.repeat(43)}?p=plan-1`,
  method: 'PUT',
  expiresAt: '2026-12-11T10:10:00.000Z',
  maxBytes: 10_485_760,
  acceptedTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
};

function harness(answer: () => Response, base?: string) {
  const calls: { method: string; path: string; headers: Headers; body: unknown }[] = [];
  const registered: Registered[] = [];
  const server = {
    registerTool: (name: string, _config: unknown, handler: Registered['handler']) => {
      registered.push({ name, handler });
    },
  } as unknown as McpServer;
  const env = {
    ...(base ? { CONSENT_BASE_URL: base } : {}),
    API: {
      fetch: async (request: Request) => {
        const url = new URL(request.url);
        if (url.pathname.endsWith('/events')) return new Response(null, { status: 204 });
        const text = await request.text();
        calls.push({
          method: request.method,
          path: `${url.pathname}${url.search}`,
          headers: request.headers,
          body: text ? JSON.parse(text) : null,
        });
        return answer();
      },
    },
  } as unknown as Env;
  registerTools(server, env);
  const upload = (args: unknown) =>
    registered.find((r) => r.name === 'upload_image')!.handler(args, AUTHED) as Promise<{
      isError?: boolean;
      content: { text: string }[];
      structuredContent?: Record<string, unknown>;
    }>;
  return { calls, upload };
}

describe('upload_image with putUrl', () => {
  it('mints a URL on the editor’s host as the caller, naming the tool, and sends no bytes', async () => {
    const { calls, upload } = harness(() => Response.json(MINTED));
    const answer = await upload({ projectId: 'plan-1', putUrl: true, name: 'Main.png' });
    expect(answer.isError).not.toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      method: 'POST',
      path: '/api/images/upload-url?p=plan-1',
      body: { name: 'Main.png' },
    });
    expect(calls[0]!.headers.get('Authorization')).toBe('Bearer tok_test');
    expect(calls[0]!.headers.get('X-Image-Source')).toBe('mcp');
    expect(answer.structuredContent).toEqual({
      putUrl: `https://www.liveplanner.app${MINTED.path}`,
      method: 'PUT',
      expiresAt: MINTED.expiresAt,
      maxBytes: MINTED.maxBytes,
      acceptedTypes: MINTED.acceptedTypes,
      next: expect.stringContaining('curl -sS -T <file> "<putUrl>"'),
    });
  });

  it('names the deployment’s own editor host (staging, local)', async () => {
    const { upload } = harness(() => Response.json(MINTED), 'https://staging.liveplanner.app');
    const answer = await upload({ projectId: 'plan-1', putUrl: true });
    expect(answer.structuredContent!['putUrl']).toBe(
      `https://staging.liveplanner.app${MINTED.path}`,
    );
  });

  it('refuses putUrl beside data or url, before asking the api', async () => {
    const { calls, upload } = harness(() => Response.json(MINTED));
    for (const extra of [{ data: 'iVBORw0KGgo=' }, { url: 'https://example.com/a.png' }]) {
      const answer = await upload({ projectId: 'plan-1', putUrl: true, ...extra });
      expect(answer.isError).toBe(true);
      expect(answer.content[0]!.text).toContain('Give putUrl alone');
    }
    expect(calls).toEqual([]);
  });

  it('words a Viewer, a plan it cannot reach and too many waiting URLs', async () => {
    const cases: [number, string, string][] = [
      [403, 'forbidden', 'You can view this plan but not add pictures to it.'],
      [404, 'not_found', 'No such plan, or it is not shared with you.'],
      [429, 'upload_tickets_full', 'Too many upload URLs are waiting on this plan.'],
    ];
    for (const [status, error, words] of cases) {
      const { upload } = harness(() => Response.json({ error }, { status }));
      const answer = await upload({ projectId: 'plan-1', putUrl: true });
      expect(answer.isError).toBe(true);
      expect(answer.content[0]!.text).toContain(words);
    }
  });
});
