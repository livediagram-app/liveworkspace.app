// POST /api/sites/<id>/tabs/<tabId>/pages: an agent's Pages edit, its page changes
// (docs/specs/024-agents/pages-for-agents.md "The route"), for the CLI, the MCP and any script.
import type { PagesRequest } from '@livesites/api-schema';
import { parsePagesRequest } from '@livesites/edit-operations';
import { submitPages } from '../changesets/pages';
import { handleAgentEdit } from './agent-edit-route';
import type { SiteRouteContext } from './context';

export const handleTabPages = (ctx: SiteRouteContext, id: string, tabId: string) =>
  handleAgentEdit<PagesRequest>(ctx, id, tabId, {
    log: '[pages-agent]',
    parse: parsePagesRequest,
    submit: (args, request) => submitPages({ ...args, request }),
  });
