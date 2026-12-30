// The moderation door (docs/specs/040-publishing/abuse.md "Taking a site down", blueprint publish-api.md "Reports and
// moderation"): the owner's bearer token alone, never a person's identity. Without MODERATION_TOKEN every door is
// a 404.
//   POST /api/moderation/sites/<siteId>   { action: 'hold' | 'restore' | 'take-down', reason }
//   GET  /api/moderation/sites?host=<hostname, or a free address's URL>
//   GET  /api/moderation/reports?since=<ms>

import { json } from '../responses';
import type { Env } from '../types';
import { addressKeyOf } from './publish-env';
import { siteRegistry } from './site-registry';
import type { ModerationAction } from './registry-core';

const ACTIONS: readonly ModerationAction[] = ['hold', 'restore', 'take-down'];

async function tokenMatches(given: string, expected: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(given)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

export async function handleModeration(request: Request, env: Env): Promise<Response> {
  const notFound = () => json({ error: 'not_found' }, { status: 404 });
  const registry = siteRegistry(env);
  if (!env.MODERATION_TOKEN || !registry) return notFound();
  const bearer =
    /^Bearer\s+(.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]?.trim() ?? '';
  if (!bearer || !(await tokenMatches(bearer, env.MODERATION_TOKEN))) return notFound();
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
    let body: { action?: unknown; reason?: unknown };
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
    const reason = typeof body.reason === 'string' ? body.reason.slice(0, 500) : null;
    const site = await registry.moderate(segments[3]!, action, reason, 'moderator');
    return site ? json({ site }) : notFound();
  }

  if (segments[2] === 'reports' && request.method === 'GET') {
    const since = Number(url.searchParams.get('since') ?? 0);
    return json({ reports: await registry.reportsSince(Number.isFinite(since) ? since : 0) });
  }

  return notFound();
}
