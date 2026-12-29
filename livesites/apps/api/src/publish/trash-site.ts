// A site in the Trash goes offline (docs/specs/040-publishing/publishing.md "A site in the Trash"): the index's
// standing door (routes/internal-items.ts) says where the site stands after a trash, restore, move or archive. Trashed,
// a live site is unpublished as Unpublish takes it (its address held, its custom domain kept, serving "This site isn't
// published"), remembered as live when trashed; out of the Trash, one that was live then is live again on its last
// build. Both are the registry's and idempotent, so a standing repeated or out of order changes nothing.

import type { RegistryApi } from './publish-service';
import type { Env } from '../types';
import { siteRegistry } from './site-registry';

export async function publishStanding(
  env: Pick<Env, 'SITE_REGISTRY'>,
  siteId: string,
  trashed: boolean,
  registry: Pick<RegistryApi, 'trash' | 'untrash'> | null = siteRegistry(env),
): Promise<void> {
  if (!registry) return;
  const site = trashed ? await registry.trash(siteId) : await registry.untrash(siteId);
  if (site) console.info('[publish] trash standing', { siteId, trashed, state: site.state });
}
