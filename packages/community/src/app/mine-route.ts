// `GET /api/community/mine`: My Shares (liveworkspace/docs/specs/007-community/community.md "App routes"). Every
// other Community read, and likes and reports, go from the page straight to the service. My Shares needs a signed-in
// author, and only the app's api can say who that is, so it asks the service for them. Personal, so never cached.
// `DELETE /api/community/mine/<post>` removes one of them wherever its document is now, so somebody who left the space
// it is in can still take down what carries their name ("Who may publish, edit and remove"). The document's own check
// finds the post gone and removes its link.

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

// My Shares' Remove: the service removes the person's own post and nobody else's, never one hidden after reports.
export async function answerCommunityRemoveMine(req: {
  postId: string;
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
    return r.noContent();
  }
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  if (res.status >= 500) return r.json({ error: 'community_unavailable' }, { status: 502 });
  return r.json({ error: body?.error ?? 'not_found' }, { status: res.status });
}

/** What `/api/community/<...>` reads of an app's request context. */
export type CommunityMineContext = {
  request: Request;
  env: CommunityAppEnv;
  segments: readonly string[];
  accountUserId?: string | null;
};

/**
 * An app's `/api/community/*` handler, built once at module scope from its service client and answers: switched off
 * (`communityOn`), there is no Community to answer for, and the routes under it are `GET /api/community/mine` and
 * `DELETE /api/community/mine/<post>`.
 */
export function createCommunityMineRoute(deps: {
  service: CommunityAppClient;
  responses: Pick<CommunityResponses, 'json' | 'noContent' | 'notFound' | 'signInRequired'>;
}): (ctx: CommunityMineContext) => Promise<Response> {
  const { service, responses } = deps;
  return async (ctx) => {
    const { request, env, segments } = ctx;
    if (!communityOn(env)) return responses.notFound();
    if (segments[2] !== 'mine') return responses.notFound();
    if (segments.length === 4 && segments[3] && request.method === 'DELETE') {
      return answerCommunityRemoveMine({
        postId: segments[3],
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
