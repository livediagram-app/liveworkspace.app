// A site deleted for good (the index's purge, an account closed) leaves nothing published
// (docs/specs/040-publishing/custom-domains.md "Removing a domain", publishing.md "Unpublishing"): its custom domain
// removed at Cloudflare and freed, its addresses unpublished (the free name held for 30 days, as after Unpublish, so
// nobody takes it over at once), and every built file, picture and video under `sites/<siteId>/` deleted. A site never
// published, or a deployment that doesn't publish, has nothing to do.

import { deleteCustomHostname } from './cloudflare-saas';
import { deletePrefix, type RegistryApi } from './publish-service';
import { saasOf } from './publish-routes';
import type { Env } from '../types';
import { siteRegistry } from './site-registry';

export async function forgetPublishedSite(env: Env, siteId: string): Promise<void> {
  const registry = siteRegistry(env) as unknown as RegistryApi | null;
  const reg = registry ? await registry.site(siteId) : null;
  if (registry && reg) {
    const saas = saasOf(env);
    // A Cloudflare that can't be reached leaves its hostname behind, answering the No Site page: the site still goes.
    if (saas && reg.domain?.cfId)
      await deleteCustomHostname(saas, reg.domain.cfId).catch((err: unknown) =>
        console.warn('[publish] custom hostname not removed', { siteId, reason: String(err) }),
      );
    if (reg.domain) await registry.removeDomain(siteId);
    await registry.unpublish(siteId);
  }
  if (env.SITES_BUCKET) await deletePrefix(env.SITES_BUCKET, `sites/${siteId}/`);
}
