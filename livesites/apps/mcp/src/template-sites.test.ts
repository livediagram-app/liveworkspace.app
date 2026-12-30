import { describe, expect, it, vi } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';

// The renderer cannot load here; the stub hands back the structured result.
vi.mock('./image-result', () => ({
  imageResult: (data: unknown) => ({ content: [], structuredContent: data }),
}));

import { registerTools } from './tools';
import { SITE_TEMPLATES, validSiteTemplateIds } from '@livesites/templates/site';

// A template makes a site (docs/specs/015-api/mcp-server.md §4.3, docs/specs/030-site/section-library.md "The fork's
// template kinds"): a site template's id its site, a fork kind the site it maps to or the Blank Site, never a
// wireframe tab.

type Made = {
  tabs: {
    name: string;
    elements: unknown[];
    site?: { settings: { name: string; template?: string }; pages: unknown[] };
  }[];
};

function harness() {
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
        if (request.method === 'POST' && path === '/sites') {
          created.push(await request.json<Made>());
          return Response.json({});
        }
        if (/\/sites\/[^/]+$/.test(path))
          return Response.json({ site: { id: 'd', tabs: [{ id: 't', name: 'T' }] } });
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
  return { call, created };
}

describe('create_site with a template', () => {
  it.each([
    ['wireframe-online-store', 'bakery', 'Harbour & Hearth'],
    ['wireframe-website', 'saas', 'Shiftwell'],
    ['saas', 'saas', 'Shiftwell'],
  ])('makes %s the %s site, its tab named after it', async (template, id, name) => {
    const { call, created } = harness();
    const result = await call('create_site', { name: 'Design', tabs: [{ template }] });
    expect(result.isError).toBeFalsy();
    const [tab] = created[0]!.tabs;
    expect(tab!.name).toBe(name);
    expect(tab!.site?.settings.template).toBe(id);
    expect(tab!.elements).toEqual([]);
  });

  it('makes a blank kind the Blank Site, named after the site', async () => {
    const { call, created } = harness();
    await call('create_site', {
      name: 'Launch',
      tabs: [{ name: 'Home', template: 'blank-wireframe-browser' }],
    });
    const [tab] = created[0]!.tabs;
    expect(tab!.name).toBe('Home');
    expect(tab!.site?.pages).toHaveLength(1);
  });
});

// docs/specs/015-api/mcp-server.md §4.5: the site templates, the fork's kinds no longer listed but still taken.
describe('list_templates', () => {
  it('lists the site templates and the Blank Site, no wireframe kind', async () => {
    const { call } = harness();
    const result = await call('list_templates', {});
    const { templates, categories } = result.structuredContent as {
      templates: { kind: string; title: string; category: string }[];
      categories: { id: string }[];
    };
    expect(templates.map((t) => t.kind)).toEqual([...SITE_TEMPLATES.map((t) => t.id), 'blank']);
    expect(templates[0]).toMatchObject({ title: 'Harbour & Hearth', category: 'food-drink' });
    for (const t of templates) expect(categories.some((c) => c.id === t.category)).toBe(true);
  });
});

describe('an unknown template', () => {
  it('is refused naming the closest site templates and every listed id', async () => {
    const { call, created } = harness();
    const near = await call('create_site', {
      name: 'Site',
      tabs: [{ name: 'Home', template: 'sourdough' }],
    });
    expect(near.isError).toBe(true);
    expect(near.content![0]!.text).toBe(
      `Tab "Home": Unknown template "sourdough". Closest: bakery. Templates: ${validSiteTemplateIds()}.`,
    );
    const made = await call('create_site', {
      name: 'Site',
      tabs: [{ name: 'Home', template: 'zzzq' }],
    });
    expect(made.isError).toBe(true);
    expect(made.content![0]!.text).toMatch(
      /^Tab "Home": Unknown template "zzzq"\. Templates: food-drink: bakery/,
    );
    expect(created).toHaveLength(0);
  });
});
