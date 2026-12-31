// `GET /api/community/mine`: My Shares (liveworkspace/docs/specs/007-community/community.md "App routes"). Every
// other Community read, and likes and reports, go from the page straight to the service. My Shares needs a signed-in
// author, and only the app's api can say who that is, so it asks the service for them. Personal, so never cached.
// `DELETE /api/community/mine/<post>` removes one of them wherever its document is now, so somebody who left the space
// it is in can still take down what carries their name ("Who may publish, edit and remove"). The index then takes the
// post's link away in their name, which is what its space's audit log says; should it not be told, the document's own
// check finds the post gone and removes the link, naming nobody.

import { parseCommunityListQuery } from '../query';
import {
  communityKeyHeaders,
  communityOn,
  type CommunityAppClient,
  type CommunityAppEnv,
} from './client';
import type { CommunityResponses } from './owner-route';

export async function answerCommunityMine(req: {
  request: Request;
  env: CommunityAppEnv;
  service: CommunityAppClient;
  accountUserId: string | null;
  responses: Pick<CommunityResponses, 'json' | 'signInRequired'>;
}): Promise<Response> {
  const { request, env, service, responses: r } = req;
  if (!req.accountUserId) return r.signInRequired();
  const url = new URL(request.url);
  if (!parseCommunityListQuery(url.searchParams).ok) {
    return r.json({ error: 'invalid_query' }, { status: 400 });
  }
  const params = new URLSearchParams(url.searchParams);
  params.set('owner', req.accountUserId);
  const res = await service.call(env, `/mine?${params.toString()}`, {
    headers: communityKeyHeaders(request),
  });
  if (!res.ok) return r.json({ error: 'community_unavailable' }, { status: 502 });
  return new Response(res.body, {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });
}

/** The index as the app's server reaches it with its own key (its app client). */
export type CommunityRemovalIndex = {
  communityPostRemoved(code: string, by: string): Promise<unknown>;
};

// My Shares' Remove: the service removes the person's own post and nobody else's, never one hidden after reports. Then
// the index hears who did: the account this api verified, never anything the request says.
export async function answerCommunityRemoveMine(req: {
  postId: string;
  index: CommunityRemovalIndex | null;
  env: CommunityAppEnv;
  service: CommunityAppClient;
  accountUserId: string | null;
  responses: Pick<CommunityResponses, 'json' | 'noContent' | 'signInRequired'>;
}): Promise<Response> {
  const { env, service, responses: r } = req;
  if (!req.accountUserId) return r.signInRequired();
  const res = await service.removeOwnPost(env, req.postId, req.accountUserId);
  if (res.ok) {
    console.info('[community] removed from My Shares', { postId: req.postId });
    // Best effort, the post having gone: a service from before it named the link answers no body.
    const { shareCode } = ((await res.json().catch(() => null)) ?? {}) as { shareCode?: unknown };
    if (typeof shareCode === 'string') {
      try {
        await req.index?.communityPostRemoved(shareCode, req.accountUserId);
      } catch (err) {
        console.warn('[community] removal not named', { error: String(err) });
      }
    }
    return r.noContent();
  }
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  if (res.status >= 500) return r.json({ error: 'community_unavailable' }, { status: 502 });
  return r.json({ error: body?.error ?? 'not_found' }, { status: res.status });
}

/** What `/api/community/<...>` reads of an app's request context. */
export type CommunityMineContext<E extends CommunityAppEnv = CommunityAppEnv> = {
  request: Request;
  env: E;
  segments: readonly string[];
  accountUserId?: string | null;
};

/**
 * An app's `/api/community/*` handler, built once at module scope from its service client, its index and its answers:
 * switched off (`communityOn`), there is no Community to answer for, and the routes under it are
 * `GET /api/community/mine` and `DELETE /api/community/mine/<post>`.
 */
export function createCommunityMineRoute<E extends CommunityAppEnv>(deps: {
  service: CommunityAppClient;
  index: (env: E) => CommunityRemovalIndex | null;
  responses: Pick<CommunityResponses, 'json' | 'noContent' | 'notFound' | 'signInRequired'>;
}): (ctx: CommunityMineContext<E>) => Promise<Response> {
  const { service, responses } = deps;
  return async (ctx) => {
    const { request, env, segments } = ctx;
    if (!communityOn(env)) return responses.notFound();
    if (segments[2] !== 'mine') return responses.notFound();
    if (segments.length === 4 && segments[3] && request.method === 'DELETE') {
      return answerCommunityRemoveMine({
        postId: segments[3],
        index: deps.index(env),
        env,
        service,
        accountUserId: ctx.accountUserId ?? null,
        responses,
      });
    }
    if (segments.length !== 3 || request.method !== 'GET') return responses.notFound();
    return answerCommunityMine({
      request,
      env,
      service,
      accountUserId: ctx.accountUserId ?? null,
      responses,
    });
  };
}
