// style_project (docs/specs/015-api/mcp-server.md §4.4b, docs/specs/024-agents/agent-changesets.md "Style"): one
// tab's theme, finish or font changed, or every tab's, whatever its kind, checked and worded as the CLI's `tab style`
// (@liveplanner/agent-verbs tab-style.ts). Each tab is one style changeset, so the api recolours it as the editor's
// pick does, records it and shows it live. registerTools calls this after
// registerTabTools, so the tools list in the catalogue's order.

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ProjectResponse } from '@liveplanner/api-schema';
import { PART_WAY, styleLineFor, styleOf } from '@liveplanner/agent-verbs';
import { mcpStyleProject } from '@liveplanner/agent-verbs/mcp';
import { tabIdNamed } from '@liveworkspace/mcp-kit/tab-named';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { apiJson } from './api';
import { changesetErrorText, isChangesetRefusal, submitChangeset } from './changeset-client';
import { registerTool } from './tool-annotations';
import { errorResult, requireToken, textResult } from './tool-helpers';

type Styled = { tabId: string; name: string; rev: number | null };

export function registerStyleTool(server: McpServer, env: Env): void {
  registerTool(server, env, mcpStyleProject, async (args, extra) => {
    const token = requireToken(extra);
    const style = styleOf(args);
    if (typeof style === 'string') return errorResult(style);
    const { project } = await apiJson<ProjectResponse>(
      env,
      token,
      `/projects/${encodeURIComponent(args.projectId)}`,
    );
    // A tab by its id, or by its name when one tab alone has it; every tab the caller reaches when none is named (a
    // tab outside a tab-scoped grant answers 404, so it is left out, as is a connected tab, which stands for another file, as the other products' restyle tools do).
    let tabs = project.tabs.filter((t) => !t.outOfScope && !t.connection);
    if (args.tabId !== undefined) {
      const id = tabIdNamed(project.tabs, args.tabId) ?? args.tabId;
      tabs = project.tabs.filter((t) => t.id === id);
      if (tabs.length === 0)
        return errorResult(
          `No tab "${args.tabId}" in this plan. Tabs: ${project.tabs.map((t) => `${t.name} (${t.id})`).join(', ')}.`,
        );
    }
    if (tabs.length === 0) return errorResult('This plan has no tab you can reach.');
    // One tab after another: a refusal, or the api failing part way, stops the run, saying which tabs were restyled before it.
    const done: Styled[] = [];
    const lines: string[] = [];
    for (const tab of tabs) {
      try {
        const answer = await submitChangeset(env, token, args.projectId, tab.id, { style });
        done.push({ tabId: tab.id, name: tab.name, rev: answer.changeset?.rev ?? null });
        lines.push(styleLineFor(tab.name, style, answer.changeset !== null));
      } catch (err) {
        const refused = isChangesetRefusal(err);
        if (!refused && done.length === 0) throw err;
        const before = done.length ? ` ${lines.join(' ')}` : '';
        return errorResult(
          `Tab "${tab.name}": ${refused ? `${changesetErrorText(err)}.` : PART_WAY.message}${before}`,
        );
      }
    }
    return textResult({ projectId: args.projectId, tabs: done, lines });
  });
}
