// The tools/list answer's size (docs/specs/015-api/mcp-server.md §4.18 "A byte budget"): what a client loads each
// session, measured as the Worker sends it (compacted, output schemas shallow). Its budget holds the cut made by
// Work Tracker 1325 (129,584 characters before, 93,104 after); a change that grows the list past it says so
// here, with the new number and why, rather than in silence. Raised to 101,000 for 3D model pages (Work Tracker 1575:
// change_pages' model change and its parts, 100,838 after trimming their descriptions). livedesign raised
// its own to 101,100 when update_site's rev and find_sites' count were reworded; livesites, without model
// pages, stays well within 101,000 after the same rewording. Raised to 104,000 for the site tools (change_site and
// publish_site, the site view and create_site's site; docs/specs/024-agents/site-for-agents.md): 103,680 after
// folding change_site's per-op fields into one line on its op rather than a field each. Lowered to 91,000 when a
// site became one tab (§4.3a): add_tab and change_tabs left the list, and rename_site and delete_site their tabId,
// 90,468 after. Raised to 91,200 for change_site's item changes (add_item, duplicate_item, remove_item and move_item:
// a section's plans, questions and the rest as lists; docs/specs/030-site/section-library.md "Items"), 91,119 after
// saying their fields in one short clause. Raised to 91,400 when the shared folder fields (folder.create's --in,
// move's folder) said a folder may be named by its path too (91,299). Raised to 91,700 for change_site's concept
// rows and centre (section-library.md "Concept graphics") and the theme's transition and transitionSpeed (theme-studio.md
// "Page Transitions"), 91,650 after shortening the concept clause. Lowered to 59,500 when the tools that
// drew elements went (update_site, change_pages, change_components and create_site's elements; §4.3a), 58,722 after.
// Raised to 59,700 when upload_image took an SVG and the size to draw it at (Work Tracker 2139: 59,598).
// Kept at 59,700 for list_site_layouts (Work Tracker 2137): create_site's, share_site's and read_site's descriptions said
// their rules twice, and give it the room. Raised to 61,100 for the heading fonts by id, which scale suits a site,
// poster headings, set_header, and a section's pictures and details (Work Trackers 2130 to 2134): 61,014.
// Raised to 61,400 for a create's `folder` and `space` (Work Tracker 2142: 61,294, their words already cut to a line each).
// Raised to 61,500 for the website's own rule kinds in change_rules (Work Tracker 2112: publishing by a rule, connected
// content, waiting changes, a section shown or hidden), with On a Date, Approval Given and Publish a Site: 61,435 after
// trimming each one's format. Raised to 62,900 for the two together: 62,761.
// Raised to 63,100 for Work Tracker 2112 and 2142 together: 63,041.
// Raised to 64,200 for timed changes in change_rules (Work Tracker 2114: Show a Notice, Change Part of a Page, Put It
// Back, a date every year and a card moving to a column): 64,065 after saying the link's shape and what goes live once.
// Raised to 64,700 for a contact form's answers in change_rules (Work Tracker 2113: Contact Form Answered, Make a Card
// from the Answer, Answer, Not Replied and an email's replyTo): 64,638 after cutting each format to its shape.
import { describe, expect, it, vi } from 'vitest';
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
}));
import { compactToolList } from '@liveworkspace/mcp-kit/tool-list-compact';
import { connectTestClient } from './mcp-test-client';

export const TOOL_LIST_BUDGET_BYTES = 64_700;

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

  it('names no element format: a site takes none (mcp-server.md §4.3a)', async () => {
    const { body } = await listed();
    expect(JSON.stringify(body)).not.toMatch(/schema\/elements|\\"elementId\\"/);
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
