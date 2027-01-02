// The release of custom domains that never connect (docs/specs/040-publishing/custom-domains.md "A domain that never
// connects is released"; blueprint publish-api.md "Custom domains"): from the api's daily scheduled run, every claim
// that has not gone Live within 7 days of being added has its custom hostname deleted at Cloudflare, as Remove does,
// and is freed. A Cloudflare that can't be reached keeps the claim for the next run, so no hostname is left at
// Cloudflare with nothing here holding it.

import { DOMAIN_UNVERIFIED_RELEASE_MS, LEFT_HOSTNAMES_A_DAY } from './constants';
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

/** Deletes at Cloudflare the custom hostnames freed here with a takedown or a site deleted for good (custom-domains.md
 *  "Removing a domain"): a site's, or every site's. One that can't be deleted stays for the next daily run. Never
 *  throws: what freed them is done whatever Cloudflare says. */
export async function removeLeftHostnames(
  registry: Pick<RegistryApi, 'leftHostnames' | 'isLeftHostname' | 'settleHostname'>,
  saas: SaasConfig | null,
  siteId: string | null = null,
): Promise<{ removed: number; kept: number }> {
  const done = { removed: 0, kept: 0 };
  // With custom domains switched off there is nothing to ask from here: they wait.
  if (!saas) return done;
  try {
    for (const left of await registry.leftHostnames(LEFT_HOSTNAMES_A_DAY, siteId)) {
      // Adopted by a site that connected the domain since it was listed.
      if (!(await registry.isLeftHostname(left.cfId))) continue;
      const gone = await deleteCustomHostname(saas, left.cfId).then(
        () => true,
        (err: unknown) => {
          const why = { siteId: left.siteId, reason: String(err) };
          console.warn('[publish] custom hostname not removed', why);
          return false;
        },
      );
      await registry.settleHostname(left.cfId, gone);
      if (gone) done.removed += 1;
      else done.kept += 1;
    }
  } catch (err) {
    console.warn('[publish] left hostnames not swept', { reason: String(err) });
  }
  return done;
}
