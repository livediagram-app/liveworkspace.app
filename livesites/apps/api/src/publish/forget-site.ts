// A site deleted for good (the index's purge, an account closed) leaves nothing published
// (docs/specs/040-publishing/custom-domains.md "Removing a domain", publishing.md "Unpublishing"): its custom domain
// freed and removed at Cloudflare, its addresses unpublished (the free name held for 30 days, as after Unpublish, so
// nobody takes it over at once), and every built file, picture and video under `sites/<siteId>/` deleted. A site never
// published, or a deployment that doesn't publish, has nothing to do.

import { removeLeftHostnames } from './domain-sweep';
import { deletePrefix, type RegistryApi } from './publish-service';
import { saasOf } from './publish-routes';
import type { Env } from '../types';
import { siteRegistry } from './site-registry';

export async function forgetPublishedSite(env: Env, siteId: string): Promise<void> {
  const registry = siteRegistry(env) as unknown as RegistryApi | null;
  const reg = registry ? await registry.site(siteId) : null;
  if (registry && reg) {
    await registry.forget(siteId);
    // A Cloudflare that can't be reached leaves its hostname for the daily run: the site still goes.
    await removeLeftHostnames(registry, saasOf(env), siteId);
  }
  if (env.SITES_BUCKET) await deletePrefix(env.SITES_BUCKET, `sites/${siteId}/`);
  if (registry && reg) await registry.forgotFiles(siteId);
}
