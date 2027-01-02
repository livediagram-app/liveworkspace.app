// The MCP tools (docs/specs/015-api/mcp-server.md §4; docs/specs/024-agents/knowledgebase-for-agents.md). Each is a
// thin wrapper over the api worker: the page tools first (knowledge-read-tools.ts, knowledge-write-tools.ts), then
// the tools every liveworkspace app has for the knowledgebase itself. The api calls a knowledgebase a `document`,
// which is why those tools carry that word. The shared result and auth plumbing is tool-helpers.ts.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type {
  DocumentResponse,
  KnowledgePagesResponse,
  ShareLinkResponse,
} from '@liveknowledge/api-schema';
import {
  DEFAULT_MCP_SHARE_LEVEL,
  isKnowledgePageRow,
  PAGE_TRASH_DAYS,
  restorableDaysOf,
  type TrashedDocument,
  type TrashPagesResponse,
} from '@liveknowledge/api-schema';
import { templateCatalogue } from '@liveknowledge/templates';
import { ApiError, apiFetch, apiJson, clientFor, reportApiFailure } from './api';
import type { Env } from '@liveworkspace/mcp-kit/env';
import {
  deleteRefusal,
  knowledgePath,
  namedDeleteRefusal,
  searchDocuments,
} from '@liveknowledge/agent-verbs';
import { deepLink, errorResult, requireToken, shareUrl, textResult } from './tool-helpers';
import { registerImageTools } from './image-tools';
import { registerTool } from './tool-annotations';
import { registerArchiveTools } from './archive-tools';
import { registerThreadTools } from './thread-tools';
import { registerRuleTools } from './rule-tools';
import { registerCreateTool } from './create-tool';
import { registerKnowledgeReadTools } from './knowledge-read-tools';
import { registerKnowledgeWriteTools } from './knowledge-write-tools';
import { registerPageFeedbackTools } from './page-feedback-tools';
import { registerPageTrashTools } from './page-trash-tools';
import { registerLabelTools } from './label-tools';
import { registerCourseTools } from './course-tools';
import { registerAiEditingTool } from './ai-editing-tool';

import { pageRowNamed } from './page-named';
import {
  mcpDeleteDocument,
  mcpFindDocuments,
  mcpListTemplates,
  mcpListTrash,
  mcpRenameDocument,
  mcpRestoreDocument,
  mcpShareDocument,
  mcpStyleDocument,
  knowledgeStyleWriteOf,
  restyledLine,
} from '@liveknowledge/agent-verbs/mcp';

// The id of the page a rename or a delete names by id or title: one read of the page tree, no page's writing.
async function pageIdOf(env: Env, token: string, documentId: string, page: string) {
  const { pages } = await apiJson<KnowledgePagesResponse>(
    env,
    token,
    knowledgePath(documentId, 'pages'),
  );
  // A connected file in the tree is no page to rename or delete (links-and-embeds.md).
  return pageRowNamed(pages.filter(isKnowledgePageRow), page).tab;
}

export function registerTools(server: McpServer, env: Env): void {
  // The page tools, get_context at their head (docs/specs/024-agents/knowledgebase-for-agents.md).
  registerKnowledgeReadTools(server, env);
  registerKnowledgeWriteTools(server, env);
  // The labels: listed, changed by name, and put on pages (label-tools.ts).
  registerLabelTools(server, env);
  // Courses: listed, and who one is for chosen (course-tools.ts).
  registerCourseTools(server, env);
  // The page Trash: a page and its subpages in, the Trash listed, a page back (page-trash-tools.ts).
  registerPageTrashTools(server, env);
  registerPageFeedbackTools(server, env);

  registerTool(server, env, mcpFindDocuments, async (args, extra) => {
    const token = requireToken(extra);
    // Personal + team shared libraries (docs/specs/013-workspace/team-shared-documents.md): a knowledgebase filed
    // into a team leaves the personal list, so both are searched, at the index in one request
    // (@liveworkspace/agent-verbs/find `searchFiles`).
    const found = await searchDocuments(clientFor(env, token), args.query, args.limit ?? 20, {
      archived: args.archived,
      archivedIn: args.archivedIn,
      shared: args.shared,
    });
    const matched = found.map((d) => ({ ...d, url: deepLink(env, d.id) }));
    return textResult({
      count: matched.length,
      documents: matched,
      next:
        matched.length === 0
          ? 'No knowledgebase matches: try fewer words, or create_document makes one.'
          : 'get_context with a knowledgebase’s id as documentId, then search_pages.',
    });
  });

  registerCreateTool(server, env);

  registerTool(server, env, mcpRenameDocument, async (args, extra) => {
    const token = requireToken(extra);
    if (args.page) {
      // The tab name route: the name only, relayed to anyone with the knowledgebase open
      // (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab renames").
      const page = await pageIdOf(env, token, args.documentId, args.page);
      const { tab } = await apiJson<{ tab: { name: string } }>(
        env,
        token,
        `${knowledgePath(args.documentId, 'tabs', page)}/name`,
        { method: 'PUT', body: JSON.stringify({ name: args.name }) },
      );
      return textResult({ renamed: 'page', page, name: tab.name });
    }
    const { document: liveDoc } = await apiJson<DocumentResponse>(
      env,
      token,
      knowledgePath(args.documentId),
      { method: 'PUT', body: JSON.stringify({ name: args.name }) },
    );
    return textResult({
      renamed: 'document',
      id: liveDoc.id,
      name: liveDoc.name,
      url: deepLink(env, liveDoc.id),
    });
  });

  // A knowledgebase's look at any time: the metadata write's knowledgeStyle, strict, relayed to every open editor.
  registerTool(server, env, mcpStyleDocument, async (args, extra) => {
    const token = requireToken(extra);
    const { documentId, ...fields } = args;
    const write = knowledgeStyleWriteOf(fields);
    if (!write)
      return errorResult(
        'Give at least one of theme, font, headingFont, bodyFont, textSize, lineSpacing, headingStyle and accent.',
      );
    try {
      const { document: liveDoc } = await apiJson<DocumentResponse>(
        env,
        token,
        knowledgePath(documentId),
        { method: 'PUT', body: JSON.stringify({ knowledgeStyle: write }) },
      );
      return textResult({
        documentId,
        style: liveDoc.knowledgeStyle,
        lines: [restyledLine(write)],
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        let message = '';
        try {
          const parsed = (JSON.parse(err.body) as { message?: unknown }).message;
          message = typeof parsed === 'string' ? parsed : '';
        } catch {
          // Not the style refusal's JSON: thrown as it is below.
        }
        if (message) return errorResult(message);
      }
      throw err;
    }
  });

  // AI Editing, on the person's request (ai-editing-tool.ts).
  registerAiEditingTool(server, env);

  registerTool(server, env, mcpShareDocument, async (args, extra) => {
    const token = requireToken(extra);
    // Default to Participant (docs/specs/013-workspace/share-roles.md): people take part without reshaping the
    // knowledgebase, and an automated share never silently grants edit. The api's own default is edit, so the role
    // is always sent.
    const role = args.role ?? DEFAULT_MCP_SHARE_LEVEL;
    const { link } = await apiJson<ShareLinkResponse>(
      env,
      token,
      `${knowledgePath(args.documentId)}/share`,
      { method: 'POST', body: JSON.stringify({ role, expiry: args.expiry ?? 'never' }) },
    );
    return textResult({
      url: shareUrl(env, link.code),
      role: link.role,
      expiresAt: link.expiresAt,
      documentUrl: deepLink(env, args.documentId),
    });
  });

  // Archived (docs/specs/015-api/mcp-server.md "Archived"): archive_document and unarchive_document.
  registerArchiveTools(server, env);

  registerTool(server, env, mcpDeleteDocument, async (args, extra) => {
    const token = requireToken(extra);
    // A whole knowledgebase only ever goes to the Trash (docs/specs/013-workspace/trash.md): a permanent delete
    // is the REST API's, never an AI tool's. A page goes to its knowledgebase's page Trash (knowledgebases-and-
    // pages.md "The page Trash"), which a person restores from in the editor.
    const page = args.page ? await pageIdOf(env, token, args.documentId, args.page) : null;
    // A page goes with every page under it, as trash_page and the editor's Delete take it (POST .../trash/<page>);
    // a knowledgebase by its DELETE, which answers 204 with no body, so apiFetch reads either.
    const res = page
      ? await apiFetch(env, token, knowledgePath(args.documentId, 'trash', page), {
          method: 'POST',
        })
      : await apiFetch(env, token, knowledgePath(args.documentId), { method: 'DELETE' });
    if (!res.ok) {
      // A 5xx is a real failure worth surfacing on the Exceptions dashboard;
      // a 4xx (bad id, last page) is model-correctable and not reported.
      if (res.status >= 500) reportApiFailure(env, `Http${res.status}`);
      // A refusal the api names (an archived knowledgebase, a read-only token) is worded as every other tool words
      // it, never as the last page's 409 or the 403 below.
      const named = await namedDeleteRefusal(res.clone());
      if (named) throw named;
      const said = page ? await refusalMessage(res) : null;
      return errorResult(
        `Could not delete (${res.status}). ${said ?? deleteWords(res.status, !!page)}`,
      );
    }
    const moved = page ? await res.json<TrashPagesResponse>() : null;
    return textResult(
      page
        ? {
            deleted: 'page',
            documentId: args.documentId,
            page,
            pages: moved?.trashed?.length ?? 1,
            trashed: true,
            restorableForDays: PAGE_TRASH_DAYS,
          }
        : {
            deleted: 'document',
            documentId: args.documentId,
            trashed: true,
            // The days its space's tier gives it, from the delete door's X-Trash-Purge-At (Work Tracker 1582).
            restorableForDays: restorableDaysOf(res.headers),
          },
    );
  });

  registerTool(server, env, mcpRestoreDocument, async (args, extra) => {
    const token = requireToken(extra);
    try {
      const { document: liveDoc } = await apiJson<{
        document?: { id: string; name: string } | null;
      }>(env, token, `/trash/${encodeURIComponent(args.documentId)}/restore`, { method: 'POST' });
      return textResult({
        restored: 'document',
        id: liveDoc?.id ?? args.documentId,
        name: liveDoc?.name ?? null,
        url: deepLink(env, liveDoc?.id ?? args.documentId),
      });
    } catch (err) {
      // Live, not in the Trash: nothing was restored, and the model hears so rather than "restored".
      if (err instanceof ApiError && err.status === 409) {
        return errorResult(
          'That knowledgebase is not in the Trash, so nothing was restored: it is already live.',
        );
      }
      // Not in the Trash, or not the user's to restore: model-correctable.
      if (err instanceof ApiError && err.status === 404) {
        return errorResult(
          'That knowledgebase is not in the Trash, or is not yours to restore. Check the id with list_trash.',
        );
      }
      throw err;
    }
  });

  // The Trash (docs/specs/013-workspace/trash.md, docs/specs/015-api/mcp-server.md §4.9):
  // what delete_document put there, and the way back. Same authorisation as
  // GET /api/trash and POST /api/trash/<id>/restore: the user's personal Trash
  // and every team Trash they have joined.
  registerTool(server, env, mcpListTrash, async (_args, extra) => {
    const token = requireToken(extra);
    const { trash } = await apiJson<{ trash?: TrashedDocument[] }>(env, token, '/trash');
    return textResult({
      trash: (trash ?? []).map((t) => ({
        id: t.id,
        name: t.name,
        library: t.teamName ?? (t.teamId ? 'team' : 'personal'),
        reason: t.reason,
        deletedAt: new Date(t.trashedAt).toISOString(),
        purgeAt: new Date(t.purgeAt).toISOString(),
      })),
    });
  });

  registerTool(server, env, mcpListTemplates, async (_args, extra) => {
    requireToken(extra);
    return textResult(templateCatalogue());
  });

  // The user's image gallery (docs/specs/015-api/mcp-server.md §4.5b).
  registerImageTools(server, env);

  // Comment threads (docs/specs/015-api/mcp-server.md "Comment threads"): list_threads and change_threads.
  registerThreadTools(server, env);

  // Automations rules (docs/specs/013-workspace/automations.md "Agents"): list_rules and change_rules.
  registerRuleTools(server, env);
}

// A page move's refusal in the api's own words (a locked page, the last page), when it sent some.
async function refusalMessage(res: Response): Promise<string | null> {
  try {
    const { error, message } = await res.json<{ error?: unknown; message?: unknown }>();
    // The last page is said in this product's words below; every other refusal as the api words it.
    if (error === 'last_tab') return null;
    return typeof message === 'string' && message ? message : null;
  } catch {
    return null;
  }
}

// Why a delete was refused, in this product's words: the shared ones name a page a tab and point at a tool this
// server does not have.
function deleteWords(status: number, page: boolean): string {
  if (page && status === 404)
    return 'No such page in this knowledgebase: list_pages lists its pages.';
  if (page && status === 409) return 'A knowledgebase keeps at least one page: this is its last.';
  if (status === 403)
    return 'This connection may not delete here: deleting is for an Editor’s connection, and a read-only one deletes nothing.';
  return deleteRefusal(status, page);
}
