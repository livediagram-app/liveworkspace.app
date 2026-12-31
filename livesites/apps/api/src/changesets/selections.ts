import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { readRoomSelections, type RoomSelection } from '../room-client';
import type { SiteEnv } from '../types';

// The selections on the tab, the agent owner's own marked by their person tag.
export async function readSelections(
  env: SiteEnv,
  siteId: string,
  tabId: string,
  ownerId: string,
): Promise<RoomSelection[] | null> {
  return readRoomSelections(env, siteId, tabId, await personTagFor(siteId, ownerId));
}
