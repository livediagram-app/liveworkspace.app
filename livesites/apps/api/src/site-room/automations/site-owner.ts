// Who a site's rules write to about the site itself: its owner, while they are one of its people.
import type { SiteEnv } from '../../types';
import { siteItemOutline } from './kit-outline';

/** The site's owner, while they are one of its people: a team's site outlives its maker's place in it. */
export async function ownerOfSite(env: SiteEnv, siteId: string): Promise<string | null> {
  const { ownerId, people } = await siteItemOutline(env, siteId);
  return ownerId && people.some((p) => p.id === ownerId) ? ownerId : null;
}
