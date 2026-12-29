// style_site (docs/specs/015-api/mcp-server.md §4.9g): a tab's theme, finish or font changed after it was made, one
// tab or every tab of the site, through the run the CLI's `tab style` shares (styleTabs).
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { styleTabs } from '@livesites/agent-verbs';
import { mcpStyleSite } from '@livesites/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { clientFor } from './api';
import { registerTool } from './tool-annotations';
import { deepLink, errorResult, requireToken, textResult } from './tool-helpers';

export function registerStyleTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpStyleSite, async (args, extra) => {
    const api = clientFor(env, requireToken(extra));
    const done = await styleTabs(api, args.siteId, args.tabId, args, 'mcp');
    if (!done.ok) return errorResult(done.message);
    return textResult({
      siteId: args.siteId,
      tabs: done.tabs,
      lines: done.lines,
      url: deepLink(env, args.siteId),
    });
  });
}
