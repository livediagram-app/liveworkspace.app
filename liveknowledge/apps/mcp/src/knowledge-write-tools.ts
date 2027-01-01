// The tools that change a knowledgebase's pages (docs/specs/024-agents/knowledgebase-for-agents.md "MCP tools"):
// create_page, suggest_edit (a replace, a removal or an append) and move_page of a never-verified subtree (the
// `suggest` scope), write_page and any
// move_page (the `write` scope). Each is one
// request to the api, which holds the rules: the scopes, the share roles, and that an agent never rewrites a
// verified page. A refusal comes back in the api's own words, naming what to call instead (tool-annotations.ts).
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type {
  CreatePageResponse,
  MovePageResponse,
  PagesAnswer,
  SuggestEditResponse,
} from '@liveknowledge/api-schema';
import {
  SUGGEST_MAX_CHARS,
  mcpCreatePage,
  mcpMovePage,
  mcpSuggestEdit,
  mcpWritePage,
} from '@liveknowledge/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import {
  apiRefusalOf,
  jsonBody,
  knowledgePath,
  labelPage,
  withPictureUrlsUploaded,
} from '@liveknowledge/agent-verbs';
import type { ApiClient } from '@liveworkspace/api-client';
import { MCP_GALLERY_WORDS } from '@liveworkspace/mcp-kit/gallery-tools';
import { drawGallerySvg } from './image-tools';
import { knowledgeApi } from './knowledge-client';
import { registerTool } from './tool-annotations';
import { deepLink, errorResult, textResult } from './tool-helpers';
import { createdNext } from './change-next';

// The Markdown with its pictures' https URLs fetched into its space's gallery and named by id (knowledgebase-for-
// agents.md "Pictures in a page's Markdown"); a URL that fails is the tool's error, naming it.
const withPictures = (api: ApiClient, file: string, markdown: string) =>
  withPictureUrlsUploaded(api, markdown, {
    source: 'mcp',
    words: MCP_GALLERY_WORDS,
    file,
    svg: drawGallerySvg,
  });

// The labels a call puts on a page after its write. The write has landed by now, so a failure is part of its answer,
// never an error: the call sent again would make a second page, or append the passage twice.
async function labelsAfter(
  api: ApiClient,
  documentId: string,
  page: string,
  labels: readonly string[] | undefined,
): Promise<{ carried?: string[]; missed: string }> {
  if (!labels?.length) return { missed: '' };
  try {
    return {
      carried: (await labelPage(api, documentId, page, { add: labels })).labels,
      missed: '',
    };
  } catch (err) {
    const why = apiRefusalOf(err)?.message ?? 'The api failed.';
    return {
      missed: `The page is saved, but its labels were not put on it: ${why} Put them on with label_page; never send this write again. `,
    };
  }
}

export function registerKnowledgeWriteTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpCreatePage, async (args, extra) => {
    const api = await knowledgeApi(server, env, extra);
    const markdown =
      args.markdown === undefined
        ? undefined
        : await withPictures(api, args.documentId, args.markdown);
    const { page, trust, aiWrite, sentFrom } = await api.json<
      CreatePageResponse & { sentFrom?: 'recorded' | 'not recorded' }
    >(
      knowledgePath(args.documentId, 'pages'),
      jsonBody('POST', {
        title: args.title,
        markdown,
        ...(args.parent ? { parent: args.parent } : {}),
        ...(args.sentFrom ? { sentFrom: args.sentFrom } : {}),
      }),
    );
    const verified = trust ?? 'never-verified';
    // Its labels after the page, as label_page puts them (knowledgebase-for-agents.md "Labels for agents").
    const { carried, missed } = await labelsAfter(api, args.documentId, page.tab, args.labels);
    return textResult({
      page: page.tab,
      title: page.title,
      ...(page.parent ? { parent: page.parent } : {}),
      verified,
      direct_write: aiWrite === true,
      ...(carried ? { labels: carried } : {}),
      ...(sentFrom ? { sentFrom } : {}),
      url: deepLink(env, args.documentId),
      next: missed + createdNext(verified, aiWrite === true),
    });
  });

  registerTool(server, env, mcpSuggestEdit, async (args, extra) => {
    // An empty new_text removes old_text (knowledgebase-for-agents.md "Removing a passage with suggest_edit"); with no
    // old_text there is nothing to suggest.
    if (!args.new_text.trim() && !args.old_text)
      return errorResult(
        'new_text is empty and there is no old_text: send new_text to add at the end of the page, or old_text with an empty new_text to suggest removing that passage.',
      );
    // The whole suggestion is bounded, not each part: said here, before the api counts it the same way.
    const size = args.reason.length + args.new_text.length + (args.old_text?.length ?? 0);
    if (size > SUGGEST_MAX_CHARS)
      return errorResult(
        `A suggestion is at most ${SUGGEST_MAX_CHARS} characters (reason, old_text and new_text together); this one is ${size}. Suggest a smaller passage, or several suggestions.`,
      );
    const api = await knowledgeApi(server, env, extra);
    const after = await withPictures(api, args.documentId, args.new_text);
    const { suggestion, pending } = await api.json<SuggestEditResponse>(
      knowledgePath(args.documentId, 'pages', args.page, 'suggestions'),
      jsonBody('POST', {
        reason: args.reason,
        after,
        ...(args.old_text ? { before: args.old_text } : {}),
      }),
    );
    return textResult({
      suggestion: suggestion.id,
      page: suggestion.tab,
      title: suggestion.title,
      kind: suggestion.kind,
      pending,
      url: deepLink(env, args.documentId),
      next:
        (suggestion.kind === 'remove'
          ? 'The passage is still on the page: it goes only when an Editor accepts the removal, or dismisses it, '
          : 'Nothing changed yet: an Editor accepts or dismisses it ') +
        'under Insights, Edits Suggested by Agents. Tell the user it waits there.',
    });
  });

  registerTool(server, env, mcpWritePage, async (args, extra) => {
    const api = await knowledgeApi(server, env, extra);
    // Labels alone change no writing, at every AI Editing level (knowledgebase-for-agents.md "Labels for agents").
    if (args.labels?.length && args.markdown === undefined && args.cover === undefined) {
      const labelled = await labelPage(api, args.documentId, args.page, { add: args.labels });
      return textResult({
        page: labelled.page.id,
        lines: [`The page carries ${labelled.labels.join(', ')} now; its writing did not change.`],
        labels: labelled.labels,
        url: deepLink(env, args.documentId),
        next: 'read_page reads it back; label_page takes a label off.',
      });
    }
    const markdown =
      args.markdown === undefined
        ? undefined
        : await withPictures(api, args.documentId, args.markdown);
    const answer = await api.json<PagesAnswer & { sentFrom?: 'recorded' | 'not recorded' }>(
      knowledgePath(args.documentId, 'pages', args.page),
      jsonBody('PUT', {
        ...(markdown !== undefined ? { markdown } : {}),
        ...(args.mode ? { mode: args.mode } : {}),
        // Under one heading of the page, and from another app's item (send-to-knowledge.md "Agents").
        ...(args.after ? { after: args.after } : {}),
        ...(args.sentFrom ? { sentFrom: args.sentFrom } : {}),
        // The page's cover (page-surface.md "The cover"): null takes it away.
        ...(args.cover !== undefined ? { cover: args.cover } : {}),
      }),
    );
    const { carried, missed } = await labelsAfter(api, args.documentId, answer.tab.id, args.labels);
    return textResult({
      page: answer.tab.id,
      rev: answer.tab.rev,
      lines: answer.lines,
      ...(carried ? { labels: carried } : {}),
      ...(answer.sentFrom ? { sentFrom: answer.sentFrom } : {}),
      url: deepLink(env, args.documentId),
      next:
        missed +
        (args.markdown === undefined
          ? 'The cover changed at once. read_page reads it back.'
          : 'The page changed at once and is not verified by this write. read_page reads it back.'),
    });
  });

  registerTool(server, env, mcpMovePage, async (args, extra) => {
    const api = await knowledgeApi(server, env, extra);
    const { page } = await api.json<MovePageResponse>(
      knowledgePath(args.documentId, 'pages', args.page, 'move'),
      // No parent beside a `before` goes where that page is; neither is the top level, said as null.
      jsonBody('POST', {
        ...(args.parent ? { parent: args.parent } : args.before ? {} : { parent: null }),
        ...(args.before ? { before: args.before } : {}),
      }),
    );
    return textResult({
      page: page.tab,
      title: page.title,
      ...(page.parent ? { parent: page.parent } : {}),
      depth: page.depth,
      next: 'list_pages shows the tree as it is now.',
    });
  });
}
