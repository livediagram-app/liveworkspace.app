// The site tools (docs/specs/024-agents/site-for-agents.md, docs/specs/015-api/mcp-server.md §4.9h): change_site,
// list_site_layouts and publish_site, over the calls the CLI shares (@livesites/agent-verbs). The site view is read_site's view "site".
// A refusal is a tool error that names the change and what it takes.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  changeSite,
  publishSite,
  type SiteChangeInput,
  type SiteDone,
} from '@livesites/agent-verbs';
import { mcpChangeSite, mcpListSiteLayouts, mcpPublishSite } from '@livesites/agent-verbs/mcp';
import { layoutsNamed } from '@livesites/templates/site';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { clientFor } from './api';
import { registerTool } from './tool-annotations';
import { deepLink, errorResult, requireToken, textResult } from './tool-helpers';

// A refusal names the change it stopped at, 1 first as the agent counts them.
export const siteRefusalText = (r: { message: string; change?: number }) =>
  r.change === undefined ? r.message : `Change ${r.change + 1}: ${r.message}`;

export const siteAnswerOf = (env: Env, done: SiteDone) => ({
  siteId: done.siteId,
  tabId: done.tabId,
  rev: done.tab.rev,
  lines: done.lines,
  pages: done.pages,
  checks: done.checks,
  url: deepLink(env, done.siteId),
});

export function registerSiteTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpChangeSite, async (args, extra) => {
    const api = clientFor(env, requireToken(extra));
    const done = await changeSite(
      api,
      args.siteId,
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

  // The layouts are bundled, so what one holds needs no api call.
  registerTool(server, env, mcpListSiteLayouts, async (args, extra) => {
    requireToken(extra);
    const found = layoutsNamed(args.layout);
    return 'unknown' in found ? errorResult(found.unknown) : textResult(found);
  });

  registerTool(server, env, mcpPublishSite, async (args, extra) => {
    const api = clientFor(env, requireToken(extra));
    const done = await publishSite(api, args.siteId, {
      ...(args.name ? { name: args.name } : {}),
      ...(args.unpublish ? { unpublish: true } : {}),
    });
    if (!done.ok) return errorResult(done.message);
    return textResult({
      siteId: done.siteId,
      state: done.state,
      url: done.url,
      changes: done.changes,
      warnings: done.warnings,
    });
  });
}
