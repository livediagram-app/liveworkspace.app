// What a publish runs with (docs/specs/040-publishing/blueprints/publish-api.md "The publish, step by step"), the same
// for a person's press (publish-routes.ts) and a rule's (rule-publish.ts): the site's own storage, the registry, the
// owner's plan and the pictures it may serve. Who reads its connected content is the caller's to say.

import { itemPayerScope, subscriptionClientOf } from '@liveworkspace/subscription';
import { appBaseUrl } from '../email/client';
import { mediaClient, mediaOwner } from '../media';
import type { SiteEnv } from '../types';
import { mediaPictures } from './pictures';
import { sitesDomainOf } from './publish-env';
import type { PublishContext, RegistryApi } from './publish-service';
import { siteRegistry } from './site-registry';

async function proOf(
  env: SiteEnv,
  owner: { ownerId: string; teamId: string | null },
): Promise<boolean | null> {
  const client = subscriptionClientOf(env, 'livesites.app');
  if (!client.enabled) return null;
  // The one rule of who pays for a file; nobody does for a guest's, which has Free's limits.
  const scope = itemPayerScope({ owner: owner.ownerId, team: owner.teamId });
  if (scope === null) return false;
  const entitlement = await client.entitlement(scope);
  return entitlement === null ? null : entitlement.limits.customDomains;
}

function contextOf(
  env: SiteEnv,
  siteId: string,
  registry: RegistryApi,
  meta: { ownerId: string; teamId: string | null },
  pro: boolean | null,
  owners: Set<string>,
  placed: Set<string>,
): PublishContext {
  const media = mediaClient(env);
  return {
    db: env.SITE_DB,
    bucket: env.SITES_BUCKET!,
    registry,
    siteId: siteId,
    sitesDomain: sitesDomainOf(env),
    appOrigin: appBaseUrl(env),
    ...(env.TURNSTILE_SITE_KEY ? { challengeSiteKey: env.TURNSTILE_SITE_KEY } : {}),
    owner: meta.ownerId,
    pro,
    now: Date.now,
    fetch: (input, init) => fetch(input, init),
    pictures: {
      media: mediaPictures(media, siteId),
      owners,
      placed,
    },
    ownOrigins: [
      env.APP_BASE_URL ?? 'https://www.livesites.app',
      'https://livesites.app',
      'https://www.livesites.app',
    ],
  };
}

export async function publishContextOf(
  env: SiteEnv,
  siteId: string,
  meta: { ownerId: string; teamId: string | null },
): Promise<{ pc: PublishContext; registry: RegistryApi; pro: boolean | null }> {
  const registry = siteRegistry(env) as unknown as RegistryApi;
  const [pro, ownerMedia] = await Promise.all([proOf(env, meta), mediaOwner(meta.ownerId)]);
  const pc = contextOf(env, siteId, registry, meta, pro, new Set([ownerMedia]), new Set());
  return { pc, registry, pro };
}
