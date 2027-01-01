// The tools/list answer's size (docs/specs/015-api/mcp-server.md §4.18 "A byte budget"): what a client loads each
// session, measured as the Worker sends it (compacted, output schemas shallow). Its budget holds the cut made by
// Work Tracker 1325 (250,833 characters before, 202,468 after); a change that grows the list past it says so
// here, with the new number and why, rather than in silence.
// Raised to 223,200 for Work Tracker 2112 and 2142 together: 223,081.
import { describe, expect, it, vi } from 'vitest';
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
}));
import { compactToolList } from '@liveworkspace/mcp-kit/tool-list-compact';
import { connectTestClient } from './mcp-test-client';

// 223,000 (Work Tracker 2065): two new tools, read_form_results and change_form_rounds, took it to 222,052, their
// descriptions already cut and change_form_rounds answering the rounds alone. 218,000 before (Work Tracker 2014): a board's Rows layout (`layout` on add_board and change_board, change_board's
// `sections`, `rowFields`, `tickCircles` and `tickColumn`, and the Rows settings list_items answers) took it to
// 217,437. 216,000 before (Work Tracker 1995): a Dashboard's `fields` and the field metric took it to 215,574.
export const TOOL_LIST_BUDGET_BYTES = 223_200;

type Listed = {
  name: string;
  inputSchema: { properties?: Record<string, unknown> };
  outputSchema?: { properties?: Record<string, unknown>; required?: string[] };
};

async function listed() {
  const client = await connectTestClient(async () => Response.json({}));
  const { tools } = await client.listTools();
  const body = compactToolList({ jsonrpc: '2.0', id: 1, result: { tools } }) as {
    result: { tools: Listed[] };
  };
  return { full: tools as unknown as Listed[], body, listedTools: body.result.tools };
}

describe('tools/list size', () => {
  it('stays within its byte budget', async () => {
    const { body } = await listed();
    const bytes = new TextEncoder().encode(JSON.stringify(body)).length;
    expect(bytes).toBeLessThanOrEqual(TOOL_LIST_BUDGET_BYTES);
  });

  it('carries the element format on each tool that takes elements, whole', async () => {
    const { listedTools } = await listed();
    for (const name of ['create_project', 'add_tab', 'update_project']) {
      const tool = listedTools.find((t) => t.name === name);
      expect(tool, name).toBeDefined();
      const text = JSON.stringify(tool!.inputSchema);
      // What a first call needs: every element's fields, a shape and its box.
      for (const words of ['\\"id\\"', '\\"shape\\"', '\\"width\\"'])
        expect(text, `${name} names ${words}`).toContain(words);
      expect(text, `${name} carries the whole format`).toContain('whole format');
    }
  });

  it('lists each output schema with its top level whole', async () => {
    const { full, listedTools } = await listed();
    for (const tool of full) {
      if (!tool.outputSchema) continue;
      const shown = listedTools.find((t) => t.name === tool.name)!.outputSchema!;
      expect(Object.keys(shown.properties ?? {}), tool.name).toEqual(
        Object.keys(tool.outputSchema.properties ?? {}),
      );
      expect(shown.required, tool.name).toEqual(tool.outputSchema.required);
    }
  });
});
