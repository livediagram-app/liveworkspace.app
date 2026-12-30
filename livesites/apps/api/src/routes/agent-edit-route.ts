// What an agent's Pages edit (tab-pages-route.ts) and its site changes (tab-site-route.ts) share: the gate, the
// refused body, and what follows a write. Gated like a changeset: anyone who may edit the tab (an Editor); a
// read-only token is refused before it reaches here, a Participant or a Viewer here.
import { getSite } from '../db';
import { afterChangeset } from '../changesets/after';
import { frontDoorOf } from '../changesets/front-door';
import type { Author } from '../changesets/write';
import { json } from '../responses';
import type { SiteDTO, SiteEnv } from '../types';
import { authorOf, refreshAfterWrite } from './changesets';
import { deniedEdit, gateEdit, missingSite, requireOwner, type SiteRouteContext } from './context';

type Refusal = { code: string; change?: number };

/** The write an edit makes, whoever asks for it. */
export type AgentEditArgs = {
  env: SiteEnv;
  site: SiteDTO;
  tabId: string;
  author: Author;
  tokenId: string | null;
  tokenName: string | null;
};

export async function handleAgentEdit<P extends object>(
  ctx: SiteRouteContext,
  id: string,
  tabId: string,
  edit: {
    /** Its log lines' tag. */
    log: string;
    parse: (body: unknown) => P | { refusal: Refusal };
    submit: (args: AgentEditArgs, parsed: P) => Promise<{ status: number; body: unknown }>;
  },
): Promise<Response> {
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const siteItem = await getSite(ctx.env, id);
  if (!siteItem) return missingSite(ctx, id);
  if (!(await gateEdit(ctx, id, siteItem.ownerId, siteItem.teamId, tabId)))
    return deniedEdit(ctx, id, tabId);
  const parsed = edit.parse(await ctx.request.json().catch(() => undefined));
  if ('refusal' in parsed) {
    const { code, ...rest } = parsed.refusal;
    console.info(`${edit.log} refused`, { siteId: id, tabId, code, change: rest.change ?? null });
    return json({ error: code, ...rest }, { status: 400 });
  }
  const author = await authorOf(ctx, owner);
  const result = await edit.submit(
    {
      env: ctx.env,
      site: siteItem,
      tabId,
      author,
      tokenId: ctx.token?.id ?? null,
      tokenName: ctx.token?.name ?? null,
    },
    parsed,
  );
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
