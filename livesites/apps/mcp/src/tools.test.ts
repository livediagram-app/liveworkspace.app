// Every tool this MCP registers (docs/specs/015-api/mcp-server.md §4): the suite every product's MCP runs, over this one's
// tools. What each does to what it touches is the table below, as §4.14 has it.
import { describeTools } from '@liveworkspace/mcp-kit/testing/tools-suite';
import { vi } from 'vitest';
import { deleteSiteShape } from '@livesites/agent-verbs/mcp';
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
  product: 'livesites',
  registerTools,
  noun: 'site',
  collection: 'sites',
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
    find_sites: 'read',
    read_site: 'read',
    list_templates: 'read',
    search_icons: 'read',
    create_site: 'write',
    share_site: 'destructive',
    rename_site: 'write',
    // docs/specs/015-api/mcp-server.md §4.9g: a restyle changes the look, never what is on the site.
    style_site: 'write',
    list_trash: 'read',
    restore_site: 'write',
    archive_site: 'destructive',
    unarchive_site: 'write',
    // docs/specs/015-api/mcp-server.md §4.5b: the gallery is read, never written.
    list_images: 'read',
    // docs/specs/015-api/mcp-server.md §4.5c and §4.5d: upload adds a picture; delete removes them for good.
    upload_image: 'write',
    delete_image: 'destructive',
    delete_site: 'destructive',
    // docs/specs/024-agents/site-for-agents.md: change_site removes pages and sections; publish_site replaces what
    // visitors see, and unpublish takes it down.
    change_site: 'destructive',
    publish_site: 'destructive',
    list_site_layouts: 'read',
  },
  answers: (path, request) => {
    // A tab's style (docs/specs/015-api/mcp-server.md §4.9g).
    if (path.endsWith('/pages')) {
      return {
        tab: { id: 't_1', rev: 2 },
        lines: [],
        changesetId: null,
      };
    }
    // A site edit and the Publish panel's status (docs/specs/024-agents/site-for-agents.md).
    if (path.endsWith('/site'))
      return { tab: { id: 't_1', rev: 2 }, lines: [], pages: [], checks: [] };
    if (path.includes('/publish')) {
      const status = {
        state: 'live',
        address: null,
        changes: 0,
        can: { publish: true, manage: true, signedIn: true },
      };
      return path.endsWith('/publish') && request.method === 'POST'
        ? { type: 'done', status, warnings: [] }
        : status;
    }
    return undefined;
  },
  elements: [],
  args: {
    tabs: [{ name: 'Tab 1' }],
    // style_site refuses a call with nothing to change.
    theme: 'forest',
    layout: 'hero',
  },
  noApi: ['list_templates', 'search_icons', 'list_site_layouts', 'change_threads'],
  refusedCreate: { name: 'x', site: {} },
  deleteKeys: Object.keys(deleteSiteShape),
  deletesTabs: false,
});
