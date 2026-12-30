// create_site with only a name (docs/specs/015-api/mcp-server.md §4.3), and what the two site tools say about what
// they need (docs/specs/024-agents/site-for-agents.md). Over a real MCP client, so the input schema is checked too.
import { describe, expect, it, vi } from 'vitest';
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
}));
import { connectTestClient } from './mcp-test-client';

type Made = { name: string; tabs: { name: string; elements: unknown[]; site?: unknown }[] };

async function connected() {
  const created: Made[] = [];
  const client = await connectTestClient(async (request) => {
    if (request.method === 'POST' && request.url.endsWith('/sites')) {
      created.push(await request.json<Made>());
      return Response.json({});
    }
    return Response.json({ tab: { id: 't', rev: 1, elements: [] } });
  });
  return { client, created };
}

describe('create_site with only a name', () => {
  it('makes a site of one tab holding no pages yet', async () => {
    const { client, created } = await connected();
    const result = await client.callTool({ name: 'create_site', arguments: { name: 'Harbour' } });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ name: 'Harbour', tabCount: 1 });
    expect(created).toHaveLength(1);
    expect(created[0]!.tabs).toHaveLength(1);
    expect(created[0]!.tabs[0]).toMatchObject({ name: 'Tab 1', elements: [] });
    expect(created[0]!.tabs[0]!.site).toBeUndefined();
  });
});

describe('what the site tools say they need', () => {
  it('says a name is enough, and when add_section needs a page', async () => {
    const { client } = await connected();
    const { tools } = await client.listTools();
    const create = tools.find((t) => t.name === 'create_site')!;
    expect(create.inputSchema.required).toEqual(['name']);
    expect(create.description).toMatch(
      /^Create a website from a template, blank or from a description; a name alone is enough\./,
    );
    const change = JSON.stringify(tools.find((t) => t.name === 'change_site')!.inputSchema);
    expect(change).toContain('page? (needed on a site of several pages; not for header or footer)');
  });
});
