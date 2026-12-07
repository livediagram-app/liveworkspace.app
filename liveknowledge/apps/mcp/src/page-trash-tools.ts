// The page Trash for agents (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page Trash", "Agents";
// owner 2026-12-07, Work Tracker 1626): trash_page moves a page and every page under it in (POST .../trash/<page>),
// list_page_trash lists the Trash and restore_page brings a page back, so an agent can undo its own move. No tool
// deletes a page for good or empties the Trash: the api refuses a token those doors, and none is called here.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  PAGE_TRASH_DAYS,
  trashDaysLeft,
  type PageRestoreResponse,
  type PageTrashResponse,
  type TrashedPage,
  type TrashPagesResponse,
} from '@liveknowledge/api-schema';
import { mcpListPageTrash, mcpRestorePage, mcpTrashPage } from '@liveknowledge/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { jsonBody, knowledgePath } from '@liveknowledge/agent-verbs';
import { knowledgeApi } from './knowledge-client';
import { pageRowNamed } from './page-named';
import { registerTool } from './tool-annotations';
import { textResult } from './tool-helpers';

const trashPath = (documentId: string, ...rest: string[]) =>
  knowledgePath(documentId, 'trash', ...rest);

/** "Moved Release Process and 3 subpages to the Trash." */
export function movedWords(title: string, subpages: number): string {
  const under = subpages === 0 ? '' : ` and ${subpages} ${subpages === 1 ? 'subpage' : 'subpages'}`;
  return `Moved "${title}"${under} to the Trash.`;
}

/** The Trash's rows, and the pages that rode with each, as named rows a title can pick from. */
function namedRows(pages: readonly TrashedPage[]): { tab: string; title: string }[] {
  return pages.flatMap((p) => [
    { tab: p.id, title: p.name },
    ...p.subpages.map((s) => ({ tab: s.id, title: s.name })),
  ]);
}

export function registerPageTrashTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpTrashPage, async (args, extra) => {
    const api = await knowledgeApi(server, env, extra);
    const moved = await api.json<TrashPagesResponse>(
      trashPath(args.documentId, args.page),
      jsonBody('POST', {}),
    );
    return textResult({
      page: moved.page,
      title: moved.title,
      trashed: moved.trashed,
      subpages: moved.subpages,
      restorableForDays: PAGE_TRASH_DAYS,
      next: `${movedWords(moved.title, moved.subpages)} restore_page with page "${moved.page}" brings them back within ${PAGE_TRASH_DAYS} days; list_page_trash lists the Trash.`,
    });
  });

  registerTool(server, env, mcpListPageTrash, async (args, extra) => {
    const api = await knowledgeApi(server, env, extra);
    const { pages } = await api.json<PageTrashResponse>(trashPath(args.documentId));
    const now = Date.now();
    return textResult({
      count: pages.length,
      pages: pages.map((p) => ({
        page: p.id,
        title: p.name,
        subpages: p.subpages.map((s) => ({ page: s.id, title: s.name })),
        deletedBy: p.trashedBy,
        deletedAt: new Date(p.trashedAt).toISOString(),
        daysLeft: trashDaysLeft(p.trashedAt, now),
      })),
      next:
        pages.length === 0
          ? 'The page Trash is empty.'
          : 'restore_page with a page’s id or title brings it back with its subpages.',
    });
  });

  registerTool(server, env, mcpRestorePage, async (args, extra) => {
    const api = await knowledgeApi(server, env, extra);
    // A title is read against the Trash, as list_page_trash shows it: one page alone, or a refusal naming each.
    const { pages } = await api.json<PageTrashResponse>(trashPath(args.documentId));
    const { tab } = pageRowNamed(namedRows(pages), args.page, {
      in: 'in the page Trash',
      lister: 'list_page_trash',
    });
    const back = await api.json<PageRestoreResponse>(
      trashPath(args.documentId, tab, 'restore'),
      jsonBody('POST', {}),
    );
    return textResult({
      restored: back.restored,
      topLevel: back.topLevel,
      next:
        (back.topLevel
          ? 'It came back at the top level: its old parent is gone. move_page puts it elsewhere. '
          : 'It is back where it stood. ') + 'list_pages shows the tree as it is now.',
    });
  });
}
