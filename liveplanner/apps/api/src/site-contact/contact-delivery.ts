// A livesites Contact form's card inside its plan's room (docs/specs/015-api/api.md "Internal", POST
// /api/internal/site-contact): the card type and status still on a board of the plan, then one card at the foot of
// that column, relayed to everyone with the plan open, its history begun as a form's. The worker checked the key and
// that the site's owner still edits the plan whole.
import { sha256Hex } from '@liveplanner/api-schema';
import { typesOf } from '@liveplanner/items';
import { appendItemHistory } from '../db/item-history';
import { readItem } from '../db/items';
import { intakeBoardsOf, intakeTargetOf } from '../email-intake/intake-boards';
import { parseTypes } from '../plan-room/plan-cards-push';
import { ANONYMOUS } from '../plan-room/plan-route';
import { createMany } from '../routes/item-routes';
import { relay } from '../routes/item-route-kit';
import type { PlanRouteContext } from '../routes/context';
import { reportServerEvent } from '../server-telemetry';
import type { PlanEnv } from '../types';
import { siteContactCardCreate, sitePerson, type SiteContactAnswer } from './contact-card';

export type SiteContactDelivery = {
  /** The message's own id, the same each time it is sent: one card however many tries arrive. */
  sendId?: string;
  siteId: string;
  siteName: string;
  typeId: string;
  status: string;
  title: string;
  description: string;
  replyTo: string | null;
  answers?: SiteContactAnswer[];
};

/** `made`; `gone` (the plan, its card type or its column isn't there any more); `full`; `busy`; `failed`. */
export type SiteContactOutcome = 'made' | 'gone' | 'full' | 'busy' | 'failed';

type ContactRoom = {
  env: PlanEnv;
  putAway: boolean;
  wrote: () => void;
  waitUntil: (promise: Promise<unknown>) => void;
};

// The card a message makes, by its site and its `sendId`, so one sent again after its answer was lost finds the card
// already there. Hashed, so nothing a site sends picks another card.
async function sentCardId(siteId: string, sendId: string): Promise<string> {
  const text = JSON.stringify(['site-contact', siteId, sendId]);
  return `sc${(await sha256Hex(new TextEncoder().encode(text))).slice(0, 30)}`;
}

// The item store's doors take a route's context: here it is no one's, inside the room.
function roomContext(room: ContactRoom): PlanRouteContext {
  const url = new URL('https://site-contact.internal/');
  return {
    request: new Request(url),
    env: room.env,
    url,
    segments: [],
    accountUserId: ANONYMOUS.accountUserId,
    verifiedUserId: ANONYMOUS.verifiedUserId,
    accountEmail: ANONYMOUS.accountEmail,
    resolveOwner: () => null,
    token: null,
    workbench: null,
    teams: null,
    bearer: null,
    grant: null,
    waitUntil: room.waitUntil,
  };
}

export async function deliverSiteContact(
  room: ContactRoom,
  planId: string,
  delivery: SiteContactDelivery,
): Promise<SiteContactOutcome> {
  const { env } = room;
  if (room.putAway) return 'gone';
  const plan = await env.PLAN_DB.prepare('SELECT item_types FROM plan WHERE id = ?')
    .bind(planId)
    .first<{ item_types: string | null }>();
  if (!plan) return 'gone';
  const id = delivery.sendId ? await sentCardId(delivery.siteId, delivery.sendId) : undefined;
  // Before the type and column are judged: the try that made the card may have been answered too late to hear of it.
  const again = async () => {
    if (!id || !(await readItem(env, planId, id))) return false;
    console.info('[site-contact] card.again', { planId });
    return true;
  };
  if (await again()) return 'made';
  const types = typesOf(parseTypes(plan.item_types));
  const boards = await intakeBoardsOf(env, planId, types);
  // Judged as an email address's target is: a type and column some board of the plan shows, else nothing is made.
  const target = intakeTargetOf(
    { typeId: delivery.typeId, status: delivery.status },
    boards,
    types,
  );
  if (!target) return 'gone';
  const create = siteContactCardCreate(
    { ...delivery, typeId: target.typeId, status: target.status },
    types.find((t) => t.id === target.typeId)?.custom ?? [],
  );
  if (typeof create === 'string') {
    console.error('[site-contact] card.unmade', { rejection: create });
    return 'failed';
  }
  const by = sitePerson(delivery.siteId, delivery.siteName);
  const ctx = roomContext(room);
  const made = await createMany(
    ctx,
    { projectId: planId, owner: by.id },
    [id ? { ...create, id } : create],
    {
      by,
    },
  );
  if (made instanceof Response) {
    // The same message, made into its card by a try that raced this one.
    if (await again()) return 'made';
    return made.status === 413 ? 'full' : 'busy';
  }
  relay(ctx, planId, made.items, [], made.rev);
  await appendItemHistory(
    env,
    planId,
    made.items.map((after) => ({ before: null, after })),
    'form',
    { role: 'system' },
  );
  room.wrote();
  room.waitUntil(reportServerEvent(env, 'Plan', 'Created', 'SiteContactCard'));
  return 'made';
}
