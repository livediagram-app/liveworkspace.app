// The bindings publishing reads (docs/specs/040-publishing/blueprints/publish-api.md "Bindings and secrets"), and
// whether they are set.

import type { Env } from '../types';

export type PublishEnv = Pick<
  Env,
  | 'SITES_BUCKET'
  | 'SITES_KV'
  | 'SITE_REGISTRY'
  | 'SITES_DOMAIN'
  | 'SITES_CNAME_TARGET'
  | 'CUSTOM_DOMAINS'
  | 'SAAS_ZONE_ID'
  | 'CLOUDFLARE_SAAS_TOKEN'
>;

const ON = /^(1|true|on|yes)$/i;

/** The domain free addresses are under. */
export function sitesDomainOf(env: Pick<Env, 'SITES_DOMAIN'>): string {
  return (env.SITES_DOMAIN ?? 'livesites.app').toLowerCase();
}

/** The hostname custom domains point their CNAME at. */
export function cnameTargetOf(env: Pick<Env, 'SITES_CNAME_TARGET' | 'SITES_DOMAIN'>): string {
  return (env.SITES_CNAME_TARGET ?? `sites.${sitesDomainOf(env)}`).toLowerCase();
}

/** Whether this deployment publishes at all: its bucket, namespace and registry bound. */
export function publishingOn(
  env: Pick<Env, 'SITES_BUCKET' | 'SITES_KV' | 'SITE_REGISTRY'>,
): boolean {
  return Boolean(env.SITES_BUCKET && env.SITES_KV && env.SITE_REGISTRY);
}

/** Whether custom domains are set up: the flag on, with the token and the zone. Nothing calls Cloudflare otherwise. */
export function customDomainsOn(
  env: Pick<Env, 'CUSTOM_DOMAINS' | 'SAAS_ZONE_ID' | 'CLOUDFLARE_SAAS_TOKEN'>,
): boolean {
  return (
    ON.test(env.CUSTOM_DOMAINS ?? '') && Boolean(env.SAAS_ZONE_ID && env.CLOUDFLARE_SAAS_TOKEN)
  );
}

/** The domains a custom domain may not be under: the free addresses' and the platform's. */
export function ourDomains(env: Pick<Env, 'SITES_DOMAIN'>): string[] {
  return [sitesDomainOf(env), 'livesites.app', 'liveworkspace.app'];
}
