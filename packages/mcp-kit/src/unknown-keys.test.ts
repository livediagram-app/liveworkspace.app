import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { knownKeys, meantKey, unknownKeyRefusal } from './unknown-keys';
import { connectTestClient } from './testing/test-client';

// A key a tool does not take was stripped by its schema without a word, so a misspelt scope ran the call wider than
// asked: style_item given tabId (its field is tab) restyled every tab.

describe('meantKey', () => {
  it.each([
    ['tabId', ['ref', 'tab', 'theme'], 'tab'],
    ['tab', ['documentId', 'tabId', 'theme'], 'tabId'],
    ['page', ['documentId', 'pageId'], 'pageId'],
    ['boardIds', ['projectId', 'boardId'], 'boardId'],
    ['TabId', ['tabId'], 'tabId'],
    ['roel', ['ref', 'role', 'expiry'], 'role'],
    ['nmae', ['ref', 'name'], 'name'],
    ['colour', ['ref', 'tab'], null],
  ] as const)('%s among %j means %s', (key, known, meant) => {
    expect(meantKey(key, known)).toBe(meant);
  });
});

describe('unknownKeyRefusal', () => {
  it('is null when every key is known', () => {
    expect(unknownKeyRefusal({ ref: 'a', tab: 't' }, ['ref', 'tab'])).toBeNull();
    expect(unknownKeyRefusal(undefined, ['ref'])).toBeNull();
  });

  it('names the key, the one it meant and every argument', () => {
    expect(unknownKeyRefusal({ ref: 'a', tabId: 't' }, ['ref', 'tab', 'theme'])).toBe(
      '"tabId" is not an argument of this tool, so nothing was done; did you mean "tab"? It takes: ref, tab, theme.',
    );
  });

  it('names every stray key, and a tool with none', () => {
    expect(unknownKeyRefusal({ a: 1, b: 2 }, [])).toBe(
      '"a", "b" are not arguments of this tool, so nothing was done. It takes no arguments.',
    );
  });
});

describe('knownKeys', () => {
  it('reads a plain or strict object’s keys, and none for a loose one', () => {
    expect(knownKeys(z.object({ a: z.string(), b: z.number() }))).toEqual(['a', 'b']);
    expect(knownKeys(z.strictObject({ a: z.string() }))).toEqual(['a']);
    expect(knownKeys(z.looseObject({}))).toBeNull();
    expect(knownKeys(z.string())).toBeNull();
  });
});

describe('refuseUnknownKeys on a real server', () => {
  async function connect() {
    const ran: unknown[] = [];
    const client = await connectTestClient(
      (server: McpServer) => {
        server.registerTool(
          'style_document',
          {
            inputSchema: {
              documentId: z.string(),
              tabId: z.string().optional(),
              theme: z.string(),
            },
          },
          async (args) => {
            ran.push(args);
            return { content: [{ type: 'text', text: 'done' }] };
          },
        );
        server.registerTool('any', { inputSchema: z.looseObject({}) }, async (args) => {
          ran.push(args);
          return { content: [{ type: 'text', text: 'done' }] };
        });
      },
      async () => new Response(null, { status: 404 }),
    );
    return { client, ran };
  }

  it('refuses a misspelt scope as a tool error before the handler runs', async () => {
    const { client, ran } = await connect();
    const result = (await client.callTool({
      name: 'style_document',
      arguments: { documentId: 'd1', tab: 't1', theme: 'forest' },
    })) as { isError?: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toBe(
      '"tab" is not an argument of this tool, so nothing was done; did you mean "tabId"? It takes: documentId, tabId, theme.',
    );
    expect(ran).toEqual([]);
  });

  it('runs a call whose keys are all known, and a loose schema’s with any', async () => {
    const { client, ran } = await connect();
    await client.callTool({
      name: 'style_document',
      arguments: { documentId: 'd1', tabId: 't1', theme: 'forest' },
    });
    await client.callTool({ name: 'any', arguments: { whatever: 1 } });
    expect(ran).toEqual([{ documentId: 'd1', tabId: 't1', theme: 'forest' }, { whatever: 1 }]);
  });
});
