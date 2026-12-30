import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts).
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
}));
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { Env } from '@liveworkspace/mcp-kit/env';
import {
  ELEMENT_VIEW_WORDS,
  NO_ELEMENT_COMPONENTS_WORDS,
  NO_ELEMENTS_CREATE_WORDS,
  NO_ELEMENTS_WORDS,
  NO_TAB_FOLDERS_WORDS,
  NO_TAB_ON_ITS_OWN_WORDS,
  ONE_TAB_CREATE_WORDS,
  NO_WIREFRAME_PAGES_WORDS,
  ONE_TAB_WORDS,
} from '@livesites/api-schema';
import { retiredArgumentRefusal } from './retired-tools';
import { buildServer } from './server';

// docs/specs/015-api/mcp-server.md §4.3a "Tools a site no longer has": a site has one page tree in one tab and is
// made of pages and sections, so a call that would make, split, file, rename or delete a tab, or draw elements, is
// refused in words, through the server the Worker builds,
// before anything reaches the api.

async function connect() {
  const sent: string[] = [];
  const env = {
    API: {
      fetch: async (request: Request) => {
        sent.push(`${request.method} ${new URL(request.url).pathname}`);
        return Response.json({ site: { id: 'd1', name: 'Site', tabs: [{ id: 't1' }] } });
      },
    },
  } as unknown as Env;
  const server = buildServer(env);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const send = clientSide.send.bind(clientSide);
  clientSide.send = (message, options) =>
    send(message, {
      ...options,
      authInfo: { token: 'lwt_test', clientId: 'test-client', scopes: [] },
    });
  await server.connect(serverSide);
  const client = new Client({ name: 'test-client', version: '0.0.0' });
  await client.connect(clientSide);
  return { client, sent };
}

const textOf = (r: Record<string, unknown>) => (r.content as { text: string }[])[0]!.text;

describe('the tools a site no longer has', () => {
  it('lists none of them', async () => {
    const { client } = await connect();
    const names = (await client.listTools()).tools.map((t) => t.name);
    for (const gone of [
      'add_tab',
      'change_tabs',
      'update_site',
      'change_pages',
      'change_components',
    ])
      expect(names, gone).not.toContain(gone);
  });

  it('refuses add_tab in words that point at change_site, and writes nothing', async () => {
    const { client, sent } = await connect();
    const r = await client.callTool({
      name: 'add_tab',
      arguments: { siteId: 'd1', name: 'About', elements: [] },
    });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toBe(ONE_TAB_WORDS);
    expect(textOf(r)).toContain('change_site');
    expect(sent).toEqual([]);
  });

  it('refuses change_tabs, whatever it asks', async () => {
    const { client, sent } = await connect();
    const r = await client.callTool({
      name: 'change_tabs',
      arguments: { siteId: 'd1', changes: [{ op: 'move', tab: 't1', folder: 'Plans' }] },
    });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toBe(NO_TAB_FOLDERS_WORDS);
    expect(sent).toEqual([]);
  });

  it.each([
    ['update_site', { mode: 'replace', elements: [] }, NO_ELEMENTS_WORDS],
    ['change_pages', { changes: [{ op: 'add' }] }, NO_WIREFRAME_PAGES_WORDS],
    ['change_components', { detach: { instance: 'i1' } }, NO_ELEMENT_COMPONENTS_WORDS],
  ])('refuses %s, pointing at change_site, and writes nothing', async (name, args, words) => {
    const { client, sent } = await connect();
    const r = await client.callTool({ name, arguments: { siteId: 'd1', ...args } });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toBe(words);
    expect(words).toContain('change_site');
    expect(sent).toEqual([]);
  });

  it('still answers an unknown tool as the SDK does', async () => {
    const { client } = await connect();
    const r = await client.callTool({ name: 'no_such_tool', arguments: {} });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toMatch(/no_such_tool/);
  });
});

describe('a tab argument a tool no longer takes', () => {
  it('refuses rename_site and delete_site given a tabId, before the unknown-argument check', async () => {
    const { client, sent } = await connect();
    for (const [name, args] of [
      ['rename_site', { siteId: 'd1', tabId: 't1', name: 'New' }],
      ['delete_site', { siteId: 'd1', tabId: 't1' }],
    ] as const) {
      const r = await client.callTool({ name, arguments: args });
      expect(r.isError, name).toBe(true);
      expect(textOf(r), name).toContain(NO_TAB_ON_ITS_OWN_WORDS);
    }
    expect(sent).toEqual([]);
  });

  it('refuses create_site given two tabs, and makes no site', async () => {
    const { client, sent } = await connect();
    const r = await client.callTool({
      name: 'create_site',
      arguments: {
        name: 'Site',
        tabs: [
          { name: 'Home', elements: [] },
          { name: 'About', elements: [] },
        ],
      },
    });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toContain(ONE_TAB_CREATE_WORDS);
    expect(sent).toEqual([]);
  });

  it.each([
    ['elements in its tab', { tabs: [{ elements: [{ id: 'a', type: 'text' }] }] }],
    ['elements in a single tab', { tab: { template: 'bakery', elements: [{ id: 'a' }] } }],
    ['elements of its own', { elements: [{ id: 'a' }] }],
    ['a layout for them', { tabs: [{ elements: [] }], layout: 'flow' }],
  ])('refuses create_site given %s, and makes no site', async (_what, args) => {
    const { client, sent } = await connect();
    const r = await client.callTool({ name: 'create_site', arguments: { name: 'Site', ...args } });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toContain(NO_ELEMENTS_CREATE_WORDS);
    expect(sent).toEqual([]);
  });

  it('refuses the views that read drawn elements', async () => {
    const { client, sent } = await connect();
    const r = await client.callTool({
      name: 'read_site',
      arguments: { siteId: 'd1', view: 'outline' },
    });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toContain(ELEMENT_VIEW_WORDS);
    expect(sent).toEqual([]);
  });

  it('lets the calls a site still has through', async () => {
    const { client, sent } = await connect();
    const r = await client.callTool({
      name: 'rename_site',
      arguments: { siteId: 'd1', name: 'New' },
    });
    expect(r.isError).toBeFalsy();
    expect(sent).toContain('PUT /api/sites/d1');
  });

  it('words only what it refuses', () => {
    expect(retiredArgumentRefusal('rename_site', { siteId: 'd1' })).toBeNull();
    expect(retiredArgumentRefusal('create_site', { name: 'x', tabs: [{}] })).toBeNull();
    expect(
      retiredArgumentRefusal('create_site', { name: 'x', tabs: [{ elements: [] }] }),
    ).toBeNull();
    expect(retiredArgumentRefusal('read_site', { siteId: 'd1', view: 'comments' })).toBeNull();
    expect(retiredArgumentRefusal('rename_site', 'junk')).toBeNull();
  });
});
