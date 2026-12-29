// Every text an agent reads from this server calls the item a site (docs/specs/015-api/mcp-server.md §4.15a "Words:
// a site"): the instructions, each tool's title and description, and every parameter's and output field's
// description. The tool names and `designId` keep the fork's noun; the one MCP serves them as `*_site`.
import { describe, expect, it, vi } from 'vitest';
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
}));
import { itemAsDesign } from '@livesites/agent-verbs/site-words';
import { connectTestClient } from './mcp-test-client';

// Every description in a JSON schema, with where it sits.
function descriptions(schema: unknown, at: string, out: Record<string, string>) {
  if (Array.isArray(schema)) schema.forEach((s, i) => descriptions(s, `${at}[${i}]`, out));
  else if (schema && typeof schema === 'object')
    for (const [key, value] of Object.entries(schema)) {
      if (key === 'description' && typeof value === 'string') out[at] = value;
      else descriptions(value, `${at}.${key}`, out);
    }
}

describe('the MCP says site', () => {
  it('in its instructions, every tool and every field', async () => {
    const client = await connectTestClient(async () => Response.json({}));
    const { tools } = await client.listTools();
    const texts: Record<string, string> = { instructions: client.getInstructions() ?? '' };
    for (const tool of tools) {
      texts[`${tool.name} title`] = tool.title ?? '';
      texts[`${tool.name} description`] = tool.description ?? '';
      descriptions(tool.inputSchema, `${tool.name} input`, texts);
      descriptions(tool.outputSchema, `${tool.name} output`, texts);
    }
    const found = Object.entries(texts).flatMap(([where, text]) =>
      itemAsDesign(text).map((w) => `${where}: ${w}`),
    );
    expect(found).toEqual([]);
  });

  it('never offers the pages livesites cut', async () => {
    const client = await connectTestClient(async () => Response.json({}));
    const { tools } = await client.listTools();
    const text = [client.getInstructions(), JSON.stringify(tools)].join('\n');
    expect(text).not.toMatch(/\b(?:logo|photo|3D model|slide) pages?\b/i);
  });
});
