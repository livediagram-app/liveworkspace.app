// What the design's room hands the item engine (blueprint automations.md "The kit";
// liveworkspace/docs/specs/018-automations/blueprints/item-engine.md "The kit"): livesites's kinds, how a run reads
// the design, and how the shared steps reach its snapshots, email and text (no tabs: a site has one, so no Add a Tab);
// the index, AI and the room's own parts are the platform's (roomKitShared). Each binding is its own
// module beside this one. Null while the room holds no design (no env, no id), so the engine has nothing to run with.
import { AUTOMATIONS_TELEMETRY_CATEGORY, KINDS } from '@livesites/design/automations';
import { roomKitShared, type ItemRoomKit } from '@liveworkspace/automations/room';
import { appBaseUrl } from '../../email/client';
import { indexAppClient } from '../../index-service';
import { reportServerEvents } from '../../server-telemetry';
import type { DesignRoom } from '../design-room';
import { kitMail } from './kit-mail';
import { designItemOutline, designTabUrl } from './kit-outline';
import { kitSnapshots } from './kit-snapshots';
import { designText } from './kit-text';

export function designKit(room: DesignRoom): ItemRoomKit | null {
  const env = room.roomEnv;
  const designId = room.designId;
  if (!env || !designId) return null;
  return {
    kinds: KINDS,
    itemId: designId,
    itemWord: 'design',
    category: AUTOMATIONS_TELEMETRY_CATEGORY,
    outline: () => designItemOutline(env, designId),
    tabUrl: (tabId) => designTabUrl(env, designId, tabId),
    snapshots: kitSnapshots(env, designId, () => room.tier.scope()),
    text: (tabId) => designText(env, designId, tabId),
    mail: kitMail(env, designId),
    // livesites has no step of its own, and offers no Add a Tab from a Template (its kinds' unavailableSteps).
    run: {},
    ...roomKitShared(room, {
      itemId: designId,
      app: 'livesites',
      baseUrl: appBaseUrl(env),
      index: indexAppClient(env),
      env,
      telemetry: (events) => reportServerEvents(env, events),
    }),
  };
}
