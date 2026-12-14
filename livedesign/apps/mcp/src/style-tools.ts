// style_design (docs/specs/015-api/mcp-server.md §4.9g): a tab's theme, finish or font changed after it was made, one
// tab or every tab of the design, through the run the CLI's `tab style` shares (styleTabs).
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { styleTabs } from '@livedesign/agent-verbs';
import { mcpStyleDesign } from '@livedesign/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { clientFor } from './api';
import { registerTool } from './tool-annotations';
import { deepLink, errorResult, requireToken, textResult } from './tool-helpers';

export function registerStyleTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpStyleDesign, async (args, extra) => {
    const api = clientFor(env, requireToken(extra));
    const done = await styleTabs(api, args.designId, args.tabId, args, 'mcp');
    if (!done.ok) return errorResult(done.message);
    return textResult({
      designId: args.designId,
      tabs: done.tabs,
      lines: done.lines,
      url: deepLink(env, args.designId),
    });
  });
}
