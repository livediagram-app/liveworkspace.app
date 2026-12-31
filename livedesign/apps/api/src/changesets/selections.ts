import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { readRoomSelections, type RoomSelection } from '../room-client';
import type { DesignEnv } from '../types';

// The selections on the tab, the agent owner's own marked by their person tag.
export async function readSelections(
  env: DesignEnv,
  designId: string,
  tabId: string,
  ownerId: string,
): Promise<RoomSelection[] | null> {
  return readRoomSelections(env, designId, tabId, await personTagFor(designId, ownerId));
}
