// style_document (docs/specs/015-api/mcp-server.md §4.9f): an existing tab's theme, finish and font, as the Tab Style
// dialog sets them. Each tab is one `style` changeset (docs/specs/024-agents/agent-changesets.md), so the api applies
// the theme exactly as the editor does, records it, and relays it to anyone with the tab open.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { DocumentResponse, TabResponse } from '@livediagram/api-schema';
import { PART_WAY } from '@livediagram/agent-verbs';
import {
  mcpStyleDocument,
  restyledLine,
  restyleIssue,
  styleGiven,
  targetTabs,
  withLook,
} from '@livediagram/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { tabIdNamed } from '@liveworkspace/mcp-kit/tab-named';
import { apiJson } from './api';
import { changesetErrorText, isChangesetRefusal, submitChangeset } from './changeset-client';
import { registerTool } from './tool-annotations';
import { errorResult, requireToken, textResult } from './tool-helpers';
import { getTab } from './template-elements';

type Restyled = { tabId: string; name: string; rev: number };

export function registerStyleTool(server: McpServer, env: Env): void {
  registerTool(server, env, mcpStyleDocument, async (args, extra) => {
    const token = requireToken(extra);
    // Checked before the first write, so a bad id never leaves the document half restyled.
    const issue = restyleIssue(args);
    if (issue) return errorResult(issue);
    const given = styleGiven(args);
    const { document } = await apiJson<DocumentResponse>(
      env,
      token,
      `/documents/${encodeURIComponent(args.documentId)}`,
    );
    const targets = targetTabs(document.tabs, args.tabId, (tabs, tabId) => {
      const id = tabIdNamed(tabs, tabId);
      return tabs.find((t) => t.id === id);
    });
    if (typeof targets === 'string') return errorResult(targets);
    const tabs: Restyled[] = [];
    const lines: string[] = [];
    for (const tab of targets) {
      try {
        // A look (docs/specs/011-theme/style-guide.md): named, or "auto" for what this tab's content suits.
        const body =
          args.style === undefined
            ? given
            : await withLook(
                given,
                args.style,
                async () => (await getTab(env, token, args.documentId, tab.id)).elements,
                tab.name,
              );
        const answer = await submitChangeset(env, token, args.documentId, tab.id, { style: body });
        // A restyle that changed nothing writes no changeset, so the revision is read instead.
        const rev = answer.changeset?.rev ?? (await tabRev(env, token, args.documentId, tab.id));
        tabs.push({ tabId: tab.id, name: tab.name, rev });
        lines.push(restyledLine(tab.name, body));
      } catch (err) {
        // A refusal, or the api failing part way: the tabs restyled before it are named.
        const refused = isChangesetRefusal(err);
        if (!refused && lines.length === 0) throw err;
        const done = lines.length ? ` ${lines.join(' ')}` : '';
        return errorResult(
          `Tab "${tab.name}": ${refused ? changesetErrorText(err) : PART_WAY.message}${done}`,
        );
      }
    }
    return textResult({ documentId: args.documentId, tabs, lines });
  });
}

async function tabRev(env: Env, token: string, documentId: string, tabId: string): Promise<number> {
  const { tab } = await apiJson<TabResponse>(
    env,
    token,
    `/documents/${encodeURIComponent(documentId)}/tabs/${encodeURIComponent(tabId)}`,
  );
  return tab.rev;
}
