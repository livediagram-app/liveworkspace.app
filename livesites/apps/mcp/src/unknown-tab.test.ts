import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts).
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
}));

import { connectTestClient } from './mcp-test-client';

// A tab id the site does not hold is named as the tab, with the site's tabs (docs/specs/015-api/mcp-server.md),
// as read_site does. The tab routes answer a bare 404, which read as "no such site".

async function connect() {
  return connectTestClient(async (request) => {
    const path = new URL(request.url).pathname.replace(/^\/api/, '');
    if (path.includes('/tabs/')) return Response.json({ error: 'not_found' }, { status: 404 });
    if (path === '/sites/d1')
      return Response.json({
        site: {
          id: 'd1',
          name: 'Brand',
          tabs: [{ id: 't1', name: 'Logo', orderIndex: 0 }],
        },
      });
    return Response.json({ error: 'not_found' }, { status: 404 });
  });
}

const textOf = (r: Record<string, unknown>) => (r.content as { text: string }[])[0]!.text;

describe('an unknown tab id', () => {
  it('style_site names the tab and lists the site’s tabs', async () => {
    const client = await connect();
    const r = await client.callTool({
      name: 'style_site',
      arguments: { siteId: 'd1', tabId: 'nope', theme: 'forest' },
    });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toMatch(/No tab "nope" in this site\. Tabs: Logo \(t1\)\./);
  });

  it('still blames the site when the site is what is missing', async () => {
    const client = await connect();
    const r = await client.callTool({
      name: 'style_site',
      arguments: { siteId: 'gone', tabId: 't1', theme: 'forest' },
    });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toMatch(/no such site/i);
  });
});

// A tab by its name (docs/specs/015-api/mcp-server.md "A tab by its name"): the tab routes know only ids, so a name one
// tab alone has is turned into its id first.
async function connectNamed() {
  const calls: string[] = [];
  const client = await connectTestClient(async (request) => {
    const path = new URL(request.url).pathname.replace(/^\/api/, '');
    calls.push(`${request.method} ${path}`);
    if (path === '/sites/d1/tabs/t1')
      return Response.json({
        tab: { id: 't1', name: 'Logo', orderIndex: 0, elements: [], rev: 1 },
      });
    if (path.includes('/tabs/')) return Response.json({ error: 'not_found' }, { status: 404 });
    if (path === '/sites/d1')
      return Response.json({
        site: { id: 'd1', name: 'Brand', tabs: [{ id: 't1', name: 'Logo', orderIndex: 0 }] },
      });
    return Response.json({ error: 'not_found' }, { status: 404 });
  });
  return { client, calls };
}

describe('a tab by its name', () => {
  it('change_site reaches the tab a name names', async () => {
    const { client, calls } = await connectNamed();
    await client.callTool({
      name: 'change_site',
      arguments: { siteId: 'd1', tabId: 'logo', changes: [{ op: 'remove_page', page: 'p2' }] },
    });
    expect(calls).toContain('POST /sites/d1/tabs/t1/site');
  });
});
