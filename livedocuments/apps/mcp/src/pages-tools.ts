// The Pages tools (docs/specs/024-agents/pages-for-agents.md, docs/specs/015-api/mcp-server.md
// §4.9d, §4.5e): change_pages, write_article and list_layouts, over the verbs the CLI shares (@livedocuments/agent-verbs). Pages are
// named by id, place or name, articles by id or title; a refusal is a tool error that says what is there.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { PageChange } from '@livedocuments/api-schema';
import {
  changePages,
  styleTabs,
  withArticlePictures,
  writeArticle,
  type PagesDone,
} from '@livedocuments/agent-verbs';
import {
  mcpChangePages,
  mcpListLayouts,
  mcpStyleDocument,
  mcpWriteArticle,
} from '@livedocuments/agent-verbs/mcp';
import { layoutsInCategory } from '@livedocuments/templates';
import { clientFor } from './api';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { drawGallerySvg } from './image-tools';
import { registerTool } from './tool-annotations';
import { VIEW_TOOL_META } from './view-tab';
import { deepLink, errorResult, requireToken, textResult } from './tool-helpers';

// A refusal names the change it stopped at, 1 first as the agent counts them.
const refusalText = (r: { message: string; change?: number }) =>
  r.change === undefined ? r.message : `Change ${r.change + 1}: ${r.message}`;

const answerOf = (env: Env, done: PagesDone) => ({
  documentId: done.documentId,
  tabId: done.tabId,
  lines: done.lines,
  pages: done.pages,
  articles: done.articles,
  rev: done.tab.rev,
  url: deepLink(env, done.documentId),
});

export function registerPagesTools(server: McpServer, env: Env): void {
  registerTool(
    server,
    env,
    mcpChangePages,
    async (args, extra) => {
      const api = clientFor(env, requireToken(extra));
      const done = await changePages(
        api,
        args.documentId,
        // A design by name passes as text: the api reads each change strictly and names the closest design.
        { ...(args.tabId ? { tabId: args.tabId } : {}), changes: args.changes as PageChange[] },
        'mcp',
      );
      if (!done.ok) return errorResult(refusalText(done));
      return textResult(answerOf(env, done));
    },
    VIEW_TOOL_META,
  );

  registerTool(
    server,
    env,
    mcpWriteArticle,
    async (args, extra) => {
      const api = clientFor(env, requireToken(extra));
      const { documentId, ...given } = args;
      // Only what was given: an absent field keeps the article's own.
      const write = Object.fromEntries(
        Object.entries(given).filter(([, v]) => v !== undefined),
      ) as Parameters<typeof writeArticle>[2];
      // Its pictures' https URLs go into the caller's gallery first (pages-for-agents.md "Pictures in an article's
      // Markdown"). A call with no Markdown goes on to the api, whose reader refuses it by name.
      if (typeof write.markdown === 'string') {
        const pictured = await withArticlePictures(
          api,
          args.documentId,
          write.markdown,
          'mcp',
          drawGallerySvg,
        );
        if (!pictured.ok) return errorResult(refusalText(pictured));
        write.markdown = pictured.markdown;
      }
      const done = await writeArticle(api, documentId, write, 'mcp');
      if (!done.ok) return errorResult(refusalText(done));
      if (!done.article) return errorResult('The article was written but could not be read back.');
      return textResult({ ...answerOf(env, done), article: done.article });
    },
    VIEW_TOOL_META,
  );
  // style_document: tab_style on the tab named, or on every tab the caller may reach, one edit each, so a theme
  // can change at any time (docs/specs/024-agents/pages-for-agents.md "Restyling a tab").
  registerTool(server, env, mcpStyleDocument, async (args, extra) => {
    const { documentId, tabId, ...look } = args;
    const done = await styleTabs(
      clientFor(env, requireToken(extra)),
      documentId,
      tabId,
      look,
      'mcp',
    );
    if (!done.ok) return errorResult(refusalText(done));
    return textResult({
      documentId,
      tabs: done.tabs,
      lines: done.lines,
      url: deepLink(env, documentId),
    });
  });
  // list_layouts: one category of the bundled catalogue, so change_pages' layout names only the categories and the
  // tool list never carries every layout (docs/specs/015-api/mcp-server.md §4.5e, Work Tracker 1767). No api call.
  registerTool(server, env, mcpListLayouts, async (args, extra) => {
    requireToken(extra);
    const found = layoutsInCategory(args.kind, args.category);
    if (!found) return errorResult(`No layout category "${String(args.category)}".`);
    const { category, layouts } = found;
    return textResult({
      kind: args.kind,
      category: category.id,
      label: category.label,
      job: category.job,
      layouts: layouts.map((l) => ({ id: l.id, label: l.label, whenToUse: l.whenToUse })),
    });
  });
}
