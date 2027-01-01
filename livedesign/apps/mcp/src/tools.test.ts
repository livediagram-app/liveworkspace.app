// Every tool this MCP registers (docs/specs/015-api/mcp-server.md §4): the suite every product's MCP runs, over this one's
// tools. What each does to what it touches is the table below, as §4.14 has it.
import { describeTools } from '@liveworkspace/mcp-kit/testing/tools-suite';
import { vi } from 'vitest';
import { deleteDesignShape } from '@livedesign/agent-verbs/mcp';
import { registerTools } from './tools';

// `./image-result` reaches the resvg WASM renderer, which cannot load in the
// plain-node test environment, the reason that file exists as its own module in
// the first place (see its header). Stubbing it is what makes tools.ts
// importable at all; rasterising is render.ts's concern, not this suite's.
vi.mock('./image-result', () => ({
  imageResult: () => ({ content: [{ type: 'text', text: 'stub image' }] }),
  tabSvg: async () => ({ svg: '<svg viewBox="0 0 10 10"></svg>', leftOut: 0 }),
}));

describeTools({
  product: 'livedesign',
  registerTools,
  noun: 'design',
  collection: 'designs',
  behaviours: {
    // docs/specs/015-api/mcp-server.md "Interactive view (MCP Apps)": the view's own read.
    view_tab: 'read',
    // "Live updates": the view's view-only room ticket, a read a read-only token may make.
    view_live: 'read',
    // docs/specs/015-api/mcp-server.md "Comment threads": change_threads deletes the agent's own comments.
    list_threads: 'read',
    // docs/specs/013-workspace/automations.md "Agents": change_rules deletes rules.
    list_rules: 'read',
    change_threads: 'destructive',
    change_rules: 'destructive',
    find_designs: 'read',
    read_design: 'read',
    list_templates: 'read',
    search_icons: 'read',
    create_design: 'write',
    add_tab: 'write',
    share_design: 'destructive',
    rename_design: 'write',
    // docs/specs/015-api/mcp-server.md §4.9g: a restyle keeps every element, only their colours move.
    style_design: 'write',
    change_tabs: 'write',
    list_trash: 'read',
    restore_design: 'write',
    archive_design: 'destructive',
    unarchive_design: 'write',
    // docs/specs/015-api/mcp-server.md §4.5b: the gallery is read, never written.
    list_images: 'read',
    // docs/specs/015-api/mcp-server.md §4.5c and §4.5d: upload adds a picture; delete removes them for good.
    upload_image: 'write',
    delete_image: 'destructive',
    update_design: 'destructive',
    delete_design: 'destructive',
    // docs/specs/024-agents/pages-for-agents.md: change_pages deletes pages and replaces their
    // content.
    change_pages: 'destructive',
    // docs/specs/015-api/mcp-server.md §4.9e: a make removes elements, a patch rewrites every instance.
    change_components: 'destructive',
  },
  answers: (path) => {
    // A Pages edit (docs/specs/024-agents/pages-for-agents.md "The route").
    if (path.endsWith('/pages')) {
      return {
        tab: { id: 't_1', rev: 2 },
        lines: [],
        pages: [],
        changesetId: null,
      };
    }
    return undefined;
  },
  elements: [],
  args: {
    // change_components takes exactly one change.
    detach: { instance: 'n1' },
    // style_design refuses a call with nothing to change.
    theme: 'forest',
  },
  noApi: ['list_templates', 'search_icons', 'change_threads'],
  refusedCreate: { name: 'x', tabs: [] },
  deleteKeys: Object.keys(deleteDesignShape),
  deletesTabs: true,
});
