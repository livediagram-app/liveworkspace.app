import { describe, expect, it, vi } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';

// The renderer cannot load here; the stub hands back the structured result.
vi.mock('./image-result', () => ({
  imageResult: (data: unknown) => ({ content: [], structuredContent: data }),
}));

import { registerTools } from './tools';

// A template makes a site (docs/specs/015-api/mcp-server.md §4.3, docs/specs/030-site/section-library.md "The fork's
// template kinds"): a site template's id its site, a fork kind the site it maps to or the Blank Site, never a
// wireframe tab; elements beside one are refused before anything is made.

const box = { id: 'pic', type: 'shape', x: 40, y: 40, width: 200, height: 100, label: 'Hello' };

type Made = {
  tabs: {
    name: string;
    elements: unknown[];
    site?: { settings: { name: string; template?: string }; pages: unknown[] };
  }[];
};

function harness(refuseAt = 0) {
  const changesets: { path: string; body: Record<string, unknown> }[] = [];
  const created: Made[] = [];
  const handlers: Record<string, (args: unknown, extra: unknown) => Promise<unknown>> = {};
  const server = {
    registerTool: (name: string, _config: unknown, h: (typeof handlers)[string]) => {
      handlers[name] = h;
    },
  } as unknown as McpServer;
  const env = {
    API: {
      fetch: async (request: Request) => {
        const url = new URL(request.url);
        const path = url.pathname.replace(/^\/api/, '');
        if (path === '/events') return new Response(null, { status: 204 });
        if (url.searchParams.get('view') === 'lint') return new Response('down', { status: 503 });
        if (request.method === 'POST' && path === '/designs') {
          created.push(await request.json<Made>());
          return Response.json({});
        }
        if (request.method === 'POST' && path.endsWith('/changesets')) {
          changesets.push({ path, body: await request.json<Record<string, unknown>>() });
          return changesets.length === refuseAt
            ? Response.json({ error: 'nope' }, { status: 409 })
            : Response.json({ changeset: { id: 'c1' }, text: 'ok' });
        }
        if (/\/designs\/[^/]+$/.test(path))
          return Response.json({ design: { id: 'd', tabs: [{ id: 't', name: 'T' }] } });
        if (/\/tabs\/[^/]+$/.test(path))
          return Response.json({ tab: { id: 't', name: 'T', elements: [], rev: 3 } });
        return new Response('nope', { status: 503 });
      },
    },
  } as unknown as Env;
  registerTools(server, env);
  const call = (name: string, args: unknown) =>
    handlers[name]!(args, { authInfo: { token: 'tok' } }) as Promise<{
      isError?: boolean;
      content?: { text?: string }[];
      structuredContent?: unknown;
    }>;
  return { call, changesets, created };
}

describe('create_design with a template', () => {
  it.each([
    ['wireframe-online-store', 'bakery', 'Harbour & Hearth'],
    ['wireframe-website', 'saas', 'Shiftwell'],
    ['saas', 'saas', 'Shiftwell'],
  ])('makes %s the %s site, its tab named after it', async (template, id, name) => {
    const { call, created } = harness();
    const result = await call('create_design', { name: 'Design', tabs: [{ template }] });
    expect(result.isError).toBeFalsy();
    const [tab] = created[0]!.tabs;
    expect(tab!.name).toBe(name);
    expect(tab!.site?.settings.template).toBe(id);
    expect(tab!.elements).toEqual([]);
  });

  it('makes a blank kind the Blank Site, named after the design', async () => {
    const { call, created } = harness();
    await call('create_design', {
      name: 'Launch',
      tabs: [{ name: 'Home', template: 'blank-wireframe-browser' }],
    });
    const [tab] = created[0]!.tabs;
    expect(tab!.name).toBe('Home');
    expect(tab!.site?.pages).toHaveLength(1);
  });

  it('refuses elements beside a template before anything is made', async () => {
    const { call, changesets, created } = harness();
    const result = await call('create_design', {
      name: 'Design',
      tabs: [{ name: 'T', template: 'wireframe-portfolio', elements: [box] }],
    });
    expect(result.isError).toBe(true);
    expect(result.content![0]!.text).toContain('Tab "T": a template makes a site');
    expect(created).toHaveLength(0);
    expect(changesets).toHaveLength(0);
  });
});

describe('add_tab with a template', () => {
  it('sends the template alone, which the api makes a site', async () => {
    const { call, changesets } = harness();
    const result = await call('add_tab', { designId: 'd', name: 'T', template: 'wireframe-blog' });
    expect(result.isError).toBeFalsy();
    expect(changesets).toHaveLength(1);
    expect(changesets[0]!.body.replace).toEqual(
      expect.objectContaining({ template: 'wireframe-blog' }),
    );
  });

  it('refuses elements beside a template before anything is written', async () => {
    const { call, changesets } = harness();
    const result = await call('add_tab', {
      designId: 'd',
      template: 'blank-wireframe-browser',
      elements: [box],
    });
    expect(result.isError).toBe(true);
    expect(result.content![0]!.text).toContain('A template makes a site');
    expect(changesets).toHaveLength(0);
  });
});
