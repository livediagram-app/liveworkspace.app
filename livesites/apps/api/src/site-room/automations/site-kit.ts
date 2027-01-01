// What the site's room hands the item engine (blueprint automations.md "The kit";
// liveworkspace/docs/specs/018-automations/blueprints/item-engine.md "The kit"): livesites's kinds, how a run reads
// the site, and how the shared steps reach its snapshots, email and text (no tabs: a site has one, so no Add a Tab);
// the index, AI and the room's own parts are the platform's (roomKitShared). Each binding is its own
// module beside this one. Null while the room holds no site (no env, no id), so the engine has nothing to run with.
import { AUTOMATIONS_TELEMETRY_CATEGORY, KINDS } from '@livesites/design/automations';
import { roomKitShared, type ItemRoomKit } from '@liveworkspace/automations/room';
import { appBaseUrl } from '../../email/client';
import { indexAppClient } from '../../index-service';
import { reportServerEvents } from '../../server-telemetry';
import type { SiteRoom } from '../site-room';
import { kitMail } from './kit-mail';
import { siteItemOutline, designTabUrl } from './kit-outline';
import { kitSnapshots } from './kit-snapshots';
import { siteText } from './kit-text';
import { sitePublishKit } from './site-publish-kit';

export function siteKit(room: SiteRoom): ItemRoomKit | null {
  const env = room.roomEnv;
  const siteId = room.siteId;
  if (!env || !siteId) return null;
  const mail = kitMail(env, siteId);
  return {
    kinds: KINDS,
    itemId: siteId,
    itemWord: 'site',
    category: AUTOMATIONS_TELEMETRY_CATEGORY,
    outline: () => siteItemOutline(env, siteId),
    tabUrl: (tabId) => designTabUrl(env, siteId, tabId),
    snapshots: kitSnapshots(env, siteId, () => room.tier.scope()),
    text: (tabId) => siteText(env, siteId, tabId),
    mail,
    // Its own steps, values and conditions (site-publish-kit.ts); no Add a Tab from a Template (its kinds'
    // unavailableSteps).
    ...sitePublishKit(room, env, siteId, mail),
    ...roomKitShared(room, {
      itemId: siteId,
      app: 'livesites',
      baseUrl: appBaseUrl(env),
      index: indexAppClient(env),
      env,
      telemetry: (events) => reportServerEvents(env, events),
    }),
  };
}
