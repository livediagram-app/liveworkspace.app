// POST /api/sites/<id>/tabs/<tabId>/site: an agent's site changes (docs/specs/024-agents/site-for-agents.md
// "change_site"), for the CLI, the MCP and any script.
import type { SiteChange } from '@livesites/api-schema';
import { parseSiteRequest } from '@livesites/edit-operations';
import { submitSite } from '../changesets/site';
import { readStoredTab } from '../changesets/stored-tab';
import { findAgentMedia } from '../site-media/agent';
import { indexFor } from '../index-service';
import { handleAgentEdit } from './agent-edit-route';
import { grantCallerOf, type SiteRouteContext } from './context';

export const handleTabSite = (ctx: SiteRouteContext, id: string, tabId: string) =>
  handleAgentEdit<{ changes: SiteChange[] }>(ctx, id, tabId, {
    log: '[site-agent]',
    parse: parseSiteRequest,
    submit: async (args, { changes }) => {
      // Links to videos, websites and our own files are read first, as the person the agent acts for.
      const index = indexFor(ctx.env, grantCallerOf(ctx));
      const found = await findAgentMedia(changes, {
        siteId: id,
        index,
        site: async () => (await readStoredTab(ctx.env, id, tabId))?.tab.site,
      });
      const result =
        'refusal' in found
          ? {
              status: 400,
              body: {
                error: found.refusal.code,
                message: found.refusal.message,
                change: found.refusal.change,
              },
            }
          : await submitSite({ ...args, changes, media: found.media });
      // Nothing was written: a file made public for it is taken back.
      if (result.status !== 200)
        await Promise.all(
          found.made.map(async (code) => {
            try {
              await index?.revokeShareLink(code);
            } catch (err) {
              console.warn('[site-agent] site link not taken back', {
                siteId: id,
                error: String(err),
              });
            }
          }),
        );
      return result;
    },
  });
