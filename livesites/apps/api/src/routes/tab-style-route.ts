// POST /api/sites/<id>/tabs/<tabId>/pages: a tab's restyle by an agent (docs/specs/015-api/mcp-server.md §4.9g), for
// the CLI's `tab style`, the MCP's style_site and any script. The path is from when it also changed wireframe pages:
// those changes are refused in words that point to change_site (docs/specs/024-agents/site-for-agents.md "No drawn
// elements").
import type { TabStyleRequest } from '@livesites/api-schema';
import { parseTabStyleRequest } from '@livesites/edit-operations';
import { submitTabStyle } from '../changesets/tab-style';
import { handleAgentEdit } from './agent-edit-route';
import type { SiteRouteContext } from './context';

export const handleTabStyle = (ctx: SiteRouteContext, id: string, tabId: string) =>
  handleAgentEdit<TabStyleRequest>(ctx, id, tabId, {
    log: '[tab-style]',
    parse: parseTabStyleRequest,
    submit: (args, request) => submitTabStyle({ ...args, request }),
  });
