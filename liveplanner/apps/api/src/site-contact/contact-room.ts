// The plan room's side of a livesites Contact form's card (plan-room.ts `siteContact`), against the room's own
// storage and env. An id nothing has written answers `gone` and stays empty.
import type { PlanRoom } from '../plan-room/plan-room';
import { bindStoredPlan, noteWrite } from '../plan-room/plan-room-content';
import {
  deliverSiteContact,
  type SiteContactDelivery,
  type SiteContactOutcome,
} from './contact-delivery';

export type { SiteContactDelivery, SiteContactOutcome };

export function answerRoomSiteContact(
  room: PlanRoom,
  planId: string,
  delivery: SiteContactDelivery,
): Promise<SiteContactOutcome> {
  if (!bindStoredPlan(room, planId)) return Promise.resolve('gone');
  return deliverSiteContact(
    {
      env: room.requireEnv(),
      putAway: room.standing.putAway,
      wrote: () => noteWrite(room),
      waitUntil: (p) => room.state.waitUntil(p),
    },
    planId,
    delivery,
  );
}
