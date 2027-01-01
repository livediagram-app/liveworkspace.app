// Every tool this MCP registers (docs/specs/015-api/mcp-server.md §4): the suite every product's MCP runs, over this one's
// tools. What each does to what it touches is the table below, as §4.14 has it.
import { describeTools } from '@liveworkspace/mcp-kit/testing/tools-suite';
import { vi } from 'vitest';
import { deleteDocumentShape } from '@livedocuments/agent-verbs/mcp';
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
  product: 'livedocuments',
  registerTools,
  noun: 'document',
  collection: 'documents',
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
    // docs/specs/015-api/mcp-server.md §4.9e: a restore writes over the tab's content.
    list_versions: 'read',
    restore_version: 'destructive',
    find_documents: 'read',
    read_document: 'read',
    list_templates: 'read',
    list_layouts: 'read',
    search_icons: 'read',
    create_document: 'write',
    add_tab: 'write',
    share_document: 'destructive',
    rename_document: 'write',
    change_tabs: 'write',
    list_trash: 'read',
    restore_document: 'write',
    archive_document: 'destructive',
    unarchive_document: 'write',
    // docs/specs/015-api/mcp-server.md §4.5b: the gallery is read, never written.
    list_images: 'read',
    // docs/specs/015-api/mcp-server.md §4.5c and §4.5d: upload adds a picture; delete removes them for good.
    upload_image: 'write',
    delete_image: 'destructive',
    update_document: 'destructive',
    // A new look over the old; colours set by hand stay, and list_versions keeps the one before.
    style_document: 'write',
    delete_document: 'destructive',
    // docs/specs/024-agents/pages-for-agents.md: change_pages deletes pages and replaces their
    // content; write_article replaces an article's text.
    change_pages: 'destructive',
    write_article: 'destructive',
  },
  answers: (path) => {
    if (path.endsWith('/versions')) return { versions: [] };
    if (/\/versions\/[^/]+\/restore$/.test(path)) return { restored: null };
    // A Pages edit (docs/specs/024-agents/pages-for-agents.md "The route").
    if (path.endsWith('/pages')) {
      const article = { flow: 'art-1', title: 'A', pages: [1], blocks: 1, words: 1, look: null };
      return {
        tab: { id: 't_1', rev: 2 },
        lines: [],
        pages: [],
        articles: [article],
        article: { ...article, created: true },
        changesetId: null,
      };
    }
    return undefined;
  },
  elements: [],
  args: {
    // list_layouts' category of a kind.
    kind: 'slide',
    category: 'intro',
  },
  noApi: ['list_templates', 'list_layouts', 'search_icons', 'change_threads'],
  refusedCreate: { name: 'x', tabs: [] },
  deleteKeys: Object.keys(deleteDocumentShape),
  deletesTabs: true,
});
