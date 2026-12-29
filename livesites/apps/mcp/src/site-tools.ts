// The site tools (docs/specs/024-agents/site-for-agents.md, docs/specs/015-api/mcp-server.md §4.9h): change_site and
// publish_site, over the calls the CLI shares (@livesites/agent-verbs). The site view is read_design's view "site".
// A refusal is a tool error that names the change and what it takes.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  changeSite,
  publishSite,
  type SiteChangeInput,
  type SiteDone,
} from '@livesites/agent-verbs';
import { mcpChangeSite, mcpPublishSite } from '@livesites/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { clientFor } from './api';
import { registerTool } from './tool-annotations';
import { deepLink, errorResult, requireToken, textResult } from './tool-helpers';

// A refusal names the change it stopped at, 1 first as the agent counts them.
export const siteRefusalText = (r: { message: string; change?: number }) =>
  r.change === undefined ? r.message : `Change ${r.change + 1}: ${r.message}`;

export const siteAnswerOf = (env: Env, done: SiteDone) => ({
  designId: done.designId,
  tabId: done.tabId,
  rev: done.tab.rev,
  lines: done.lines,
  pages: done.pages,
  checks: done.checks,
  url: deepLink(env, done.designId),
});

export function registerSiteTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpChangeSite, async (args, extra) => {
    const api = clientFor(env, requireToken(extra));
    const done = await changeSite(
      api,
      args.designId,
      {
        ...(args.tabId ? { tabId: args.tabId } : {}),
        // The api reads each change strictly; the schema only names the fields.
        changes: args.changes as SiteChangeInput[],
      },
      'mcp',
    );
    if (!done.ok) return errorResult(siteRefusalText(done));
    return textResult(siteAnswerOf(env, done));
  });

  registerTool(server, env, mcpPublishSite, async (args, extra) => {
    const api = clientFor(env, requireToken(extra));
    const done = await publishSite(api, args.designId, {
      ...(args.name ? { name: args.name } : {}),
      ...(args.unpublish ? { unpublish: true } : {}),
    });
    if (!done.ok) return errorResult(done.message);
    return textResult({
      designId: done.designId,
      state: done.state,
      url: done.url,
      changes: done.changes,
      warnings: done.warnings,
    });
  });
}
