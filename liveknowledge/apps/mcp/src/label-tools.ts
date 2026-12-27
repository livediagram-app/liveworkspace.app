// The label tools (docs/specs/024-agents/knowledgebase-for-agents.md "Labels for agents"; owner 2026-12-11, Work
// Tracker 1679): list_labels lists the knowledgebase's labels, change_labels makes, renames, recolours and deletes
// them by name, and label_page puts labels on a page and takes them off. A label is how a page is found, not what it
// says, so the api takes these at every AI Editing level from a Participant's or an Editor's connection; it holds
// the rules (a person's), and answers a refusal in words.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { mcpChangeLabels, mcpLabelPage, mcpListLabels } from '@liveknowledge/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import {
  LabelChangeStopped,
  changeLabels,
  labelPage,
  labelRowsOf,
  listLabels,
} from '@liveknowledge/agent-verbs';
import { knowledgeApi } from './knowledge-client';
import { afterChanged } from '@liveworkspace/mcp-kit/tool-result';
import { registerTool } from './tool-annotations';
import { errorResult, textResult } from './tool-helpers';

const LABEL_NEXT =
  'label_page puts labels on a page and takes them off; list_pages with labels lists the pages carrying them.';

export function registerLabelTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpListLabels, async (args, extra) => {
    const api = await knowledgeApi(server, env, extra);
    const labels = labelRowsOf(await listLabels(api, args.documentId));
    return textResult({
      count: labels.length,
      labels,
      next:
        labels.length === 0
          ? 'No labels yet: change_labels makes them, or label_page makes and puts them on a page at once.'
          : LABEL_NEXT,
    });
  });

  registerTool(server, env, mcpChangeLabels, async (args, extra) => {
    const api = await knowledgeApi(server, env, extra);
    let done: string[];
    try {
      done = await changeLabels(api, args.documentId, args.changes);
    } catch (error) {
      if (!(error instanceof LabelChangeStopped)) throw error;
      // Which changes stand, so the agent does not make them twice.
      return errorResult(
        error.done.length
          ? `${error.message} Made before it: ${error.done.join(' ')} The changes after it were not tried.`
          : `${error.message} No change was made.`,
      );
    }
    return textResult({
      done,
      labels: labelRowsOf(await listLabels(api, args.documentId).catch(afterChanged)),
      next: LABEL_NEXT,
    });
  });

  registerTool(server, env, mcpLabelPage, async (args, extra) => {
    if (!args.add?.length && !args.remove?.length)
      return errorResult(
        'Send add, remove or both: the labels to put on the page and take off, by name.',
      );
    const api = await knowledgeApi(server, env, extra);
    const answer = await labelPage(api, args.documentId, args.page, args);
    return textResult({
      page: answer.page.id,
      title: answer.page.title,
      labels: answer.labels,
      made: answer.made.map((l) => l.name),
      next: 'list_pages with labels lists the pages carrying a label; list_labels shows every label.',
    });
  });
}
