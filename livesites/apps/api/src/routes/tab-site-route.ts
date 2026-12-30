// POST /api/sites/<id>/tabs/<tabId>/site: an agent's site changes (docs/specs/024-agents/site-for-agents.md
// "change_site"), for the CLI, the MCP and any script.
import type { SiteChange } from '@livesites/api-schema';
import { parseSiteRequest } from '@livesites/edit-operations';
import { submitSite } from '../changesets/site';
import { handleAgentEdit } from './agent-edit-route';
import type { SiteRouteContext } from './context';

export const handleTabSite = (ctx: SiteRouteContext, id: string, tabId: string) =>
  handleAgentEdit<{ changes: SiteChange[] }>(ctx, id, tabId, {
    log: '[site-agent]',
    parse: parseSiteRequest,
    submit: (args, { changes }) => submitSite({ ...args, changes }),
  });
