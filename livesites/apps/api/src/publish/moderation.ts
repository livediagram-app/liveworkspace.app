// The moderation door (docs/specs/040-publishing/abuse.md "Taking a site down", blueprint publish-api.md "Reports and
// moderation"): the owner's bearer token alone, never a person's identity. Without MODERATION_TOKEN every door is
// a 404.
//   POST /api/moderation/sites/<siteId>   { action: 'hold' | 'restore' | 'take-down', reason, kind? }
//     `reason` is for the record alone; `kind`, one of the report reasons, is what the site's owner is told.
//   GET  /api/moderation/sites?host=<hostname, or a free address's URL>
//   GET  /api/moderation/reports?since=<ms>

import { timingSafeEqual } from '@liveworkspace/api-kit/service-keys';
import { json } from '../responses';
import type { Env } from '../types';
import { addressKeyOf } from './publish-env';
import { siteRegistry } from './site-registry';
import { removeLeftHostnames } from './domain-sweep';
import { sendOwedMail } from './moderation-mail';
import { saasOf } from './publish-routes';
import type { RegistryApi } from './publish-service';
import type { ModerationAction } from './registry-moderation';
import { isReportReason } from '@livesites/api-schema/publish';

const ACTIONS: readonly ModerationAction[] = ['hold', 'restore', 'take-down'];

export async function handleModeration(
  request: Request,
  env: Env,
  waitUntil: (p: Promise<unknown>) => void = (p) => void p,
): Promise<Response> {
  const notFound = () => json({ error: 'not_found' }, { status: 404 });
  const registry = siteRegistry(env);
  if (!env.MODERATION_TOKEN || !registry) return notFound();
  const bearer =
    /^Bearer\s+(.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]?.trim() ?? '';
  if (!bearer || !(await timingSafeEqual(bearer, env.MODERATION_TOKEN))) return notFound();
  const url = new URL(request.url);
  const segments = url.pathname.replace(/^\//, '').split('/');

  if (segments[2] === 'sites' && segments.length === 3 && request.method === 'GET') {
    // A hostname, a free address's internal key, or its URL (`https://www.livesites.app/live/<name>/`).
    const host = addressKeyOf(env, url.searchParams.get('host') ?? '');
    const siteId = host ? await registry.siteOfHost(host) : null;
    if (!siteId) return notFound();
    return json({
      site: await registry.site(siteId),
      moderation: await registry.moderationOf(siteId),
    });
  }

  if (segments[2] === 'sites' && segments.length === 4 && request.method === 'POST') {
    let body: { action?: unknown; reason?: unknown; kind?: unknown };
    try {
      body = await request.json<typeof body>();
    } catch {
      return json({ error: 'bad_request' }, { status: 400 });
    }
    const action = ACTIONS.find((a) => a === body.action);
    if (!action)
      return json(
        { error: 'bad_request', message: 'action is hold, restore or take-down' },
        { status: 400 },
      );
    const kind = body.kind ?? null;
    if (kind !== null && !isReportReason(kind))
      return json(
        { error: 'bad_request', message: 'kind is one of the report reasons' },
        { status: 400 },
      );
    const reason = typeof body.reason === 'string' ? body.reason.slice(0, 500) : null;
    const siteId = segments[3]!;
    const site = await registry.moderate(siteId, action, reason, 'moderator', kind);
    if (!site) return notFound();
    // The site stands as asked already: what follows from it never holds up the answer, and the daily run finishes it.
    const api = registry as unknown as RegistryApi;
    if (action === 'take-down') waitUntil(removeLeftHostnames(api, saasOf(env), siteId));
    waitUntil(sendOwedMail(env, api, siteId));
    return json({ site });
  }

  if (segments[2] === 'reports' && request.method === 'GET') {
    const since = Number(url.searchParams.get('since') ?? 0);
    return json({ reports: await registry.reportsSince(Number.isFinite(since) ? since : 0) });
  }

  return notFound();
}
