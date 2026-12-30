// The site as a rule's run reads it (blueprint automations.md "The kit": outline, tabUrl): the platform's room
// outline (@liveworkspace/api-kit/room/automations/kit-outline: name, link, owner, tabs, the owner and the team's
// joined accounts) over livesites's stored outline, its link and its accounts reads.
import type { ItemOutline } from '@liveworkspace/automations/item';
import {
  itemTabUrl,
  roomItemOutline,
  type OutlineReads,
} from '@liveworkspace/api-kit/room/automations/kit-outline';
import { siteItemUrl as linkToSite } from '../../accounts/push';
import { teamPeople } from '../../accounts/notify';
import { readParticipants } from '../../accounts/profiles';
import type { SiteEnv } from '../../types';
import { readSiteItemOutline } from '../site-content';

/** A link that opens the site in the editor. */
export const siteItemUrl = (env: SiteEnv, siteId: string): string => linkToSite(env, siteId);

/** A link that opens one of its tabs: the editor's own tab pin. */
export const designTabUrl = (env: SiteEnv, siteId: string, tabId: string): string =>
  itemTabUrl(siteItemUrl(env, siteId), tabId);

const reads = (env: SiteEnv): OutlineReads => ({
  team: (teamId) => teamPeople(env, teamId),
  ownerName: async (ownerId) => (await readParticipants(env, [ownerId])).get(ownerId)?.name,
});

/** The outline, or one for a site not started (no name, no tabs, nobody). */
export async function siteItemOutline(env: SiteEnv, siteId: string): Promise<ItemOutline> {
  const outline = await readSiteItemOutline(env, siteId);
  return roomItemOutline(outline, siteItemUrl(env, siteId), reads(env));
}
