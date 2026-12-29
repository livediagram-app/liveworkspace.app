// POST /api/designs/<id>/tabs/<tabId>/site: an agent's site changes (docs/specs/024-agents/site-for-agents.md
// "change_site"), for the CLI, the MCP and any script. Gated as the Pages route is: anyone who may edit the tab (an
// Editor), a read-only token refused before it reaches here; a Participant or a Viewer is refused.
import { parseSiteRequest } from '@livesites/edit-operations';
import { getDesign } from '../db';
import { afterChangeset } from '../changesets/after';
import { frontDoorOf } from '../changesets/front-door';
import { submitSite } from '../changesets/site';
import { json } from '../responses';
import { authorOf, refreshAfterWrite } from './changesets';
import {
  deniedEdit,
  gateEdit,
  missingDesign,
  requireOwner,
  type DesignRouteContext,
} from './context';

export async function handleTabSite(
  ctx: DesignRouteContext,
  id: string,
  tabId: string,
): Promise<Response> {
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const design = await getDesign(ctx.env, id);
  if (!design) return missingDesign(ctx, id);
  if (!(await gateEdit(ctx, id, design.ownerId, design.teamId, tabId)))
    return deniedEdit(ctx, id, tabId);
  const parsed = parseSiteRequest(await ctx.request.json().catch(() => undefined));
  if ('refusal' in parsed) {
    const { code, ...rest } = parsed.refusal;
    console.info('[site-agent] refused', {
      designId: id,
      tabId,
      code,
      change: rest.change ?? null,
    });
    return json({ error: code, ...rest }, { status: 400 });
  }
  const author = await authorOf(ctx, owner);
  const result = await submitSite({
    env: ctx.env,
    design,
    tabId,
    changes: parsed.changes,
    author,
    tokenId: ctx.token?.id ?? null,
    tokenName: ctx.token?.name ?? null,
  });
  // An agent's write counts as one applied change, by its front door, as a changeset does.
  if (result.status === 200 && ctx.token)
    ctx.waitUntil?.(afterChangeset.telemetry(ctx.env, 'Applied', frontDoorOf(ctx.request)));
  // The agent shows as present on the tab it wrote, as after a changeset.
  refreshAfterWrite(ctx, id, tabId, author, {
    status: result.status,
    body: result.status === 200 ? { changeset: true } : null,
  });
  return json(result.body, { status: result.status });
}
