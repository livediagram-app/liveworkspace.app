// Every tool this MCP registers (docs/specs/015-api/mcp-server.md §4): the suite every product's MCP runs, over this one's
// tools. What each does to what it touches is the table below, as §4.14 has it.
import { describeTools } from '@liveworkspace/mcp-kit/testing/tools-suite';
import { vi } from 'vitest';
import { isDeprecatedDescription, successorToolName } from './legacy-tool-names';
import { deleteDocumentShape } from '@livediagram/agent-verbs/mcp';
import { registerTools } from './tools';

// `./image-result` reaches the resvg WASM renderer, which cannot load in the
// plain-node test environment, the reason that file exists as its own module in
// the first place (see its header). Stubbing it is what makes tools.ts
// importable at all; rasterising is render.ts's concern, not this suite's.
vi.mock('./image-result', () => ({
  imageResult: () => ({ content: [{ type: 'text', text: 'stub image' }] }),
  tabSvg: async () => ({ svg: '<svg viewBox="0 0 10 10"></svg>', leftOut: 0 }),
  tabPicture: async () => ({
    svg: '<svg width="10" height="10"></svg>',
    png: 'iVBORw0=',
    leftOut: 0,
  }),
}));

describeTools({
  product: 'livediagram',
  registerTools,
  noun: 'document',
  collection: 'documents',
  behaviours: {
    // docs/specs/015-api/mcp-server.md "Comment threads": change_threads deletes the agent's own comments.
    list_threads: 'read',
    // docs/specs/013-workspace/automations.md "Agents": change_rules deletes rules.
    list_rules: 'read',
    // docs/specs/015-api/mcp-server.md "Interactive view (MCP Apps)": the view's own read.
    view_tab: 'read',
    view_live: 'read',
    // "Edits in the view": a rename or a move, changing nothing else.
    view_edit: 'write',
    change_threads: 'destructive',
    change_rules: 'destructive',
    find_documents: 'read',
    read_document: 'read',
    list_templates: 'read',
    search_icons: 'read',
    create_document: 'write',
    add_tab: 'write',
    share_document: 'destructive',
    rename_document: 'write',
    style_document: 'write',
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
    delete_document: 'destructive',
    // docs/specs/024-agents/mcp-export-history-import.md: export and the history read; a revert writes over the
    // tab; an import makes a new document and changes nothing that was there.
    export_document: 'read',
    list_changes: 'read',
    revert_change: 'destructive',
    import_document: 'write',
  },
  answers: (path, request) => {
    // Tab writes are changesets and the tab name route (docs/specs/024-agents/agent-changesets.md).
    // The history and its revert (docs/specs/024-agents/mcp-export-history-import.md).
    if (path.endsWith('/changesets') && request.method === 'GET') return { changesets: [] };
    if (path.endsWith('/revert')) return { changeset: null, reverted: 0, kept: [], lint: null };
    return undefined;
  },
  elements: [{ id: 'e_1', type: 'shape', shape: 'rectangle', x: 0, y: 0, width: 10, height: 10 }],
  args: {},
  argsByTool: {
    view_edit: { edits: [{ elementId: 'e_1', label: 'Renamed' }] },
    style_document: { finish: 'sketch' },
    export_document: { format: 'mermaid' },
    revert_change: { changesetId: 'cs_0000000001' },
    import_document: { text: 'flowchart LR\n  A --> B', name: undefined },
  },
  noApi: ['list_templates', 'search_icons', 'change_threads'],
  refusedCreate: { name: 'x', tabs: [] },
  deleteKeys: Object.keys(deleteDocumentShape),
  deletesTabs: true,
  // The same tools under their old names, until clients have moved on.
  deprecated: isDeprecatedDescription,
  tokenName: successorToolName,
});
