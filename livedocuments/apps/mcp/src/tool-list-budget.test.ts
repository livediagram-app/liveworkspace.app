// The tools/list answer's size (docs/specs/015-api/mcp-server.md §4.18 "A byte budget"): what a client loads each
// session, measured as the Worker sends it (compacted, output schemas shallow). Its budget holds the cut made by
// Work Tracker 1325 (136,821 characters before, 96,528 after); a change that grows the list past it says so
// here, with the new number and why, rather than in silence. 107,000 since style_document (2026-11-25): changing a
// document's theme at any time is a tool of its own, about 1,200 characters. 121,000 since Work Tracker 1728
// (2026-12-12): change_pages lists each of the 157 layout ids with when to use it, when not and what to fill in, about
// 13,000 characters, so an agent picks a layout for the job its words do rather than by its name. 124,000 since Work
// Tracker 1729 and 1730 (2026-12-12): seven Agenda slides where there were four, and the seven Content slides' fuller
// when-to-use lines, about 2,000 characters together (123,018 measured). Held at 124,000 by Work Tracker 1732
// (2026-12-12): seven Media slides in place of ten, each saying when to use it, when not and what to fill in, 123,743
// measured.
// 125,500 since Work Tracker 1731 (2026-12-12): the seven new Highlights slides say when to use each, when not and
// what to fill in, where the layouts they replace said a line (125,263 measured, with the Media slides).
// 126,000 since Work Tracker 1734 (2026-12-12): seven Steps slides in place of four, each saying when to use it, when
// not and what to fill in, the strings already cut to a line each (125,856 measured).
// 126,500 since Work Tracker 1735 (2026-12-12): seven Time slides in place of five, each saying when to use it, when
// not and what to fill in in one short line (126,221 measured, with the Intro infographic layouts).
// 127,000 since Work Tracker 1740 (2026-12-12): seven Agenda infographics in place of four, each saying when to use it,
// when not and what to fill in, cut to about 90 characters each (126,567 measured).
// 127,500 since Work Tracker 1736 (2026-12-12): Design's first seven slides, a category that had none, each saying when
// to use it, when not and what to fill in in one short line; nothing was removed to make room (127,223 measured).
// 128,000 since Work Tracker 1737 (2026-12-12): seven Detail slides in place of three, each saying when to use it, when
// not and what to fill in in one short line (127,650 measured, with the Design slides).
// 108,000 since Work Tracker 1767 (2026-12-12): change_pages' layout names the eleven layout categories and their jobs,
// and list_layouts answers one category's layouts with when to use each, in place of all 157 layouts' lines in the
// list (127,147 before, 107,090 measured with list_layouts itself). A new layout or category no longer grows it: a
// category's layouts are only ever in list_layouts' answer.
// Raised to 108,300 when upload_image took an SVG and the size to draw it at (Work Tracker 2139: 108,232).
// Raised to 108,600 for a create's `folder` and `space` (Work Tracker 2142: 108,502, their words already cut to a line each).
// Raised to 108,700 for On a Date, Approval Given and Publish a Site in change_rules' format (Work Tracker 2112:
// 108,655 after trimming them).
// Raised to 109,000 for Work Tracker 2112 and 2142 together: 108,925.
import { describe, expect, it, vi } from 'vitest';
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
}));
import { compactToolList } from '@liveworkspace/mcp-kit/tool-list-compact';
import { connectTestClient } from './mcp-test-client';

export const TOOL_LIST_BUDGET_BYTES = 109_000;
const SCHEMA_RESOURCE = 'livedocuments://schema/elements';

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

  it('carries the element format on each tool that takes elements, pointing at the resource for the rest', async () => {
    const { listedTools } = await listed();
    for (const name of ['create_document', 'add_tab', 'update_document']) {
      const tool = listedTools.find((t) => t.name === name);
      expect(tool, name).toBeDefined();
      const text = JSON.stringify(tool!.inputSchema);
      // What a first call needs: every element's fields, a node, text and an arrow's ends.
      for (const words of [
        '\\"id\\"',
        '\\"type\\"',
        '\\"shape\\"',
        '\\"width\\"',
        'pinned',
        '\\"elementId\\"',
      ])
        expect(text, `${name} names ${words}`).toContain(words);
      expect(text, `${name} points at the resource`).toContain(SCHEMA_RESOURCE);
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
