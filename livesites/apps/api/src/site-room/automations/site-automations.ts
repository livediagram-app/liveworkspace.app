// A site's Automations as its room holds them (docs/specs/013-workspace/automations.md; blueprint automations.md
// "The engine in the room"; liveworkspace/docs/specs/018-automations/blueprints/item-engine.md "Wiring an app"): the
// platform's room wiring (@liveworkspace/automations/room room-wiring.ts: the engine, the comment triggers' watch,
// where the site stands, the public doors, what a wake restores, the alarm's run and a purge), bound here to
// livesites's kinds, its tab links and its stored tab bodies. The kit the engine runs with is site-kit.ts.
import { collabIndexRowsFromElements, type Element } from '@livesites/design';
import { KINDS } from '@livesites/design/automations';
import {
  newRoomCollabWatch,
  newRoomEngine,
  newRoomStanding,
  roomDoors,
  tabElements,
  watchRules,
  type CollabWatch,
  type ItemDoorRoom,
  type ItemEngine,
  type ItemStandingKeeper,
} from '@liveworkspace/automations/room';
import { indexAppClient } from '../../index-service';
import type { SiteRoom } from '../site-room';
import { ensureSchema } from '../site-room-content';
import { siteKit } from './site-kit';
import { SiteSources } from './site-sources';
import { TimedChanges } from '../../publish/timed/timed-changes';

/** The room's engine. */
export const newSiteAutomations = (room: SiteRoom): ItemEngine =>
  newRoomEngine(room, { kinds: KINDS, kit: () => siteKit(room) });

/** The comment and action triggers' watch over each tab's threads. */
export const newCollabWatch = (room: SiteRoom): CollabWatch =>
  newRoomCollabWatch(room, {
    item: 'site',
    rows: (data) => collabIndexRowsFromElements(tabElements(data) as Element[]),
  });

/** Where the site stands at the index. */
export const newStanding = (room: SiteRoom): ItemStandingKeeper =>
  newRoomStanding(room, {
    item: 'site',
    itemWord: KINDS.itemWord,
    asks: { id: () => room.siteId, env: () => room.roomEnv, index: indexAppClient },
  });

/** The room as the public doors need it (an Incoming Webhook call, a rule email's unsubscribe). */
export const automationDoors = (room: SiteRoom): ItemDoorRoom =>
  roomDoors(room, { started: () => room.storedSchema(), ensure: () => ensureSchema(room) });

/** What the site asks the index to tell it of, compared again after every rule write. Made after the engine. */
export function newSiteSources(room: SiteRoom): SiteSources {
  const sources = new SiteSources(room);
  watchRules(room.automations, { rulesChanged: () => sources.owe() });
  return sources;
}

/** What the site's rules have up (docs/specs/040-publishing/timed-changes.md), looked at again after every rule write.
 *  Made after the engine. */
export function newTimedChanges(room: SiteRoom): TimedChanges {
  const timed = new TimedChanges(room);
  watchRules(room.automations, { rulesChanged: () => timed.owe() });
  return timed;
}
