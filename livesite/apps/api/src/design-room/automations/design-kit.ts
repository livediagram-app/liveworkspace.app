// What the design's room hands the item engine (blueprint automations.md "The kit";
// liveworkspace/docs/specs/018-automations/blueprints/item-engine.md "The kit"): livesite's kinds, how a run reads
// the design, and how the shared steps reach its snapshots, tabs, email and text;
// the index, AI and the room's own parts are the platform's (roomKitShared). Each binding is its own
// module beside this one. Null while the room holds no design (no env, no id), so the engine has nothing to run with.
import { AUTOMATIONS_TELEMETRY_CATEGORY, KINDS } from '@livesite/design/automations';
import { roomKitShared, type ItemRoomKit } from '@liveworkspace/automations/room';
import { appBaseUrl } from '../../email/client';
import { indexAppClient } from '../../index-service';
import { reportServerEvents } from '../../server-telemetry';
import type { DesignRoom } from '../design-room';
import { addTemplateTab } from './kit-add-tab';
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
    addTab: (template, name) => addTemplateTab(room, env, designId, template, name),
    mail: kitMail(env, designId),
    // livesite has no step of its own: Add a Tab from a Template is the shared step (`addTab` above).
    run: {},
    ...roomKitShared(room, {
      itemId: designId,
      app: 'livesite',
      baseUrl: appBaseUrl(env),
      index: indexAppClient(env),
      env,
      telemetry: (events) => reportServerEvents(env, events),
    }),
  };
}
