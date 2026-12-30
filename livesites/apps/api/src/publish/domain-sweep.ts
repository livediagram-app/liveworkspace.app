// The release of custom domains that never connect (docs/specs/040-publishing/custom-domains.md "A domain that never
// connects is released"; blueprint publish-api.md "Custom domains"): from the api's daily scheduled run, every claim
// that has not gone Live within 7 days of being added has its custom hostname deleted at Cloudflare, as Remove does,
// and is freed. A Cloudflare that can't be reached keeps the claim for the next run, so no hostname is left at
// Cloudflare with nothing here holding it.

import { DOMAIN_UNVERIFIED_RELEASE_MS } from './constants';
import { deleteCustomHostname, type SaasConfig } from './cloudflare-saas';
import type { RegistryApi } from './publish-service';

export type DomainSweep = { released: number; kept: number };

/** Releases each lapsed claim; answers how many went and how many wait for the next run. */
export async function sweepUnverifiedDomains(
  registry: Pick<RegistryApi, 'unverifiedDomains' | 'releaseDomain'>,
  saas: SaasConfig | null,
  now: number = Date.now(),
): Promise<DomainSweep> {
  const lapsed = await registry.unverifiedDomains(now - DOMAIN_UNVERIFIED_RELEASE_MS);
  let released = 0;
  let kept = 0;
  for (const d of lapsed) {
    if (d.cfId) {
      // With custom domains switched off there is nothing to delete at Cloudflare from here: the claim waits.
      if (!saas) {
        kept += 1;
        continue;
      }
      // Already gone at Cloudflare counts as deleted (deleteCustomHostname answers a 404 so).
      try {
        await deleteCustomHostname(saas, d.cfId);
      } catch (err) {
        console.warn('[publish] unverified domain kept', { siteId: d.siteId, reason: String(err) });
        kept += 1;
        continue;
      }
    }
    if (await registry.releaseDomain(d.siteId, d.hostname)) released += 1;
  }
  if (lapsed.length) console.info('[publish] unverified domains swept', { released, kept });
  return { released, kept };
}
