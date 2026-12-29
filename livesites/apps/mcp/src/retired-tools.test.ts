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
  NO_TAB_FOLDERS_WORDS,
  NO_TAB_ON_ITS_OWN_WORDS,
  ONE_TAB_CREATE_WORDS,
  ONE_TAB_WORDS,
} from '@livesites/api-schema';
import { retiredArgumentRefusal } from './retired-tools';
import { buildServer } from './server';

// docs/specs/015-api/mcp-server.md §4.3a "No add_tab or change_tabs": a site has one page tree in one tab, so a call
// that would make, split, file, rename or delete a tab is refused in words, through the server the Worker builds,
// before anything reaches the api.

async function connect() {
  const sent: string[] = [];
  const env = {
    API: {
      fetch: async (request: Request) => {
        sent.push(`${request.method} ${new URL(request.url).pathname}`);
        return Response.json({ design: { id: 'd1', name: 'Site', tabs: [{ id: 't1' }] } });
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

describe('the tab tools a site no longer has', () => {
  it('lists neither add_tab nor change_tabs', async () => {
    const { client } = await connect();
    const names = (await client.listTools()).tools.map((t) => t.name);
    expect(names).not.toContain('add_tab');
    expect(names).not.toContain('change_tabs');
  });

  it('refuses add_tab in words that point at change_pages, and writes nothing', async () => {
    const { client, sent } = await connect();
    const r = await client.callTool({
      name: 'add_tab',
      arguments: { designId: 'd1', name: 'About', elements: [] },
    });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toBe(
      'A livesites site has one page tree in one tab; add a page with change_pages instead.',
    );
    expect(textOf(r)).toBe(ONE_TAB_WORDS);
    expect(sent).toEqual([]);
  });

  it('refuses change_tabs, whatever it asks', async () => {
    const { client, sent } = await connect();
    const r = await client.callTool({
      name: 'change_tabs',
      arguments: { designId: 'd1', changes: [{ op: 'move', tab: 't1', folder: 'Plans' }] },
    });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toBe(NO_TAB_FOLDERS_WORDS);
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
  it('refuses rename_design and delete_design given a tabId, before the unknown-argument check', async () => {
    const { client, sent } = await connect();
    for (const [name, args] of [
      ['rename_design', { designId: 'd1', tabId: 't1', name: 'New' }],
      ['delete_design', { designId: 'd1', tabId: 't1' }],
    ] as const) {
      const r = await client.callTool({ name, arguments: args });
      expect(r.isError, name).toBe(true);
      expect(textOf(r), name).toContain(NO_TAB_ON_ITS_OWN_WORDS);
    }
    expect(sent).toEqual([]);
  });

  it('refuses create_design given two tabs, and makes no site', async () => {
    const { client, sent } = await connect();
    const r = await client.callTool({
      name: 'create_design',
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

  it('lets the calls a site still has through', async () => {
    const { client, sent } = await connect();
    const r = await client.callTool({
      name: 'rename_design',
      arguments: { designId: 'd1', name: 'New' },
    });
    expect(r.isError).toBeFalsy();
    expect(sent).toContain('PUT /api/designs/d1');
  });

  it('words only what it refuses', () => {
    expect(retiredArgumentRefusal('rename_design', { designId: 'd1' })).toBeNull();
    expect(retiredArgumentRefusal('create_design', { name: 'x', tabs: [{}] })).toBeNull();
    expect(retiredArgumentRefusal('read_design', { designId: 'd1', tabId: 't1' })).toBeNull();
    expect(retiredArgumentRefusal('rename_design', 'junk')).toBeNull();
  });
});
