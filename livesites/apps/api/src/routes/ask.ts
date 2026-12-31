// Ask AI, `POST /api/ask` (liveworkspace/docs/specs/020-ask/ask.md "The route"): a question answered from the passages
// of the open site its editor sent, on the key of the space the site is in when it has one, else on
// built-in AI under its daily allowance and, with Pro on, an AI credit. The route itself is the platform's
// (@liveworkspace/ask/server); this file says who is calling, how accounts is asked for the key, where the allowance
// is counted, and how the index is asked who pays (020-ask "AI credits").
import { askCreditsOf, serveAsk, spendAsk } from '@liveworkspace/ask/server';
import { personAiKey } from '@liveworkspace/auth-client/ai-key';
import { aiSpaceOf } from '@liveworkspace/auth-client/ai-space';
import { accountCredentials } from '../auth/accounts';
import { CORS_HEADERS, methodNotAllowed, notFound } from '../responses';
import type { RouteContext } from './context';
import { resolveSiteGrant } from './site-grant';

export async function handleAsk(ctx: RouteContext): Promise<Response> {
  if (ctx.segments.length !== 2) return notFound();
  if (ctx.request.method !== 'POST') return methodNotAllowed();
  const { env } = ctx;
  return serveAsk({
    request: ctx.request,
    // A signed-in account (in the browser, a full API token or a workbench session); a guest is refused.
    accountId: ctx.verifiedUserId,
    itemWord: 'site',
    // The key of the space the item is in, by the index's grant on it, never the page's word (ai-keys.md "Which space"):
    // null for a token or a workbench session, which run on built-in AI.
    aiKey: async ({ itemId, teamId }) =>
      personAiKey(
        accountCredentials(env),
        ctx,
        aiSpaceOf(itemId ? await resolveSiteGrant(ctx, itemId).catch(() => null) : null, teamId),
      ),
    builtIn: env.AI ?? null,
    spend: (accountId, now, cap) => spendAsk(env.SITE_ROOM, accountId, now, cap),
    // Null with Pro off: the subscription service is never asked.
    credits: askCreditsOf({
      env,
      app: 'livesites.app',
      rooms: env.SITE_ROOM,
      teams: ctx.teams,
      grant: (itemId) => resolveSiteGrant(ctx, itemId),
    }),
    headers: CORS_HEADERS,
  });
}
