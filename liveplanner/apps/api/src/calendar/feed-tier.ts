// Calendar feeds are Pro's (docs/specs/026-plan/calendar-feed.md "Tiers"; blueprint calendar-feed.md "Part 4"): the
// subscription's `calendarFeeds`, a yes or no, read on the server from the entitlement, never the browser's word. A
// plan's feed follows the plan's owner (the room's tier); the My Work feed the person's own. With Pro off every feed
// answers as before. A feed while its owner is on Free is paused: its link answers an empty calendar, its name kept.

import {
  personScope,
  isOwnerScope,
  subscriptionClientOf,
  type ItemTier,
  type OwnerScope,
} from '@liveworkspace/subscription';
import type { Env } from '../types';
import type { FeedRead } from './feed-events';

/** The limit the tier names, in a refusal and the GET's `included`. */
export const CALENDAR_FEEDS_LIMIT = 'calendarFeeds';

/** Whether the plan's owner's tier has calendar feeds: always with Pro off (a null tier) and for a plan nobody owns
 *  yet; never for a guest's plan (Free's limits). A synchronous read of what the room last heard. */
export function planFeedsIncluded(tier: Pick<ItemTier, 'limit'> | null): boolean {
  return tier === null ? true : tier.limit(CALENDAR_FEEDS_LIMIT, true);
}

/** The plan's tier asked once more when it says no (the owner may have upgraded a moment ago): whether it has calendar
 *  feeds now. The room's `recheck` asks the service at most once every few seconds. */
export async function planFeedsIncludedNow(
  tier: Pick<ItemTier, 'limit' | 'recheck'> | null,
): Promise<boolean> {
  if (planFeedsIncluded(tier)) return true;
  return (await tier!.recheck()) && planFeedsIncluded(tier);
}

/** What the My Work feed's person may know of their own tier: whether it has calendar feeds, and their scope for the
 *  dialog's offer. Null with Pro off: nothing is said and everything is allowed. */
export type PersonFeedsTier = { included: boolean; owner: OwnerScope } | null;

/**
 * The person's own tier for their My Work feed. `fresh` drops what the client remembers first, for a refusal about to
 * be answered (a press straight after an upgrade). The client answers its last for up to a day when the service is
 * out of reach, then Free (019 "Entitlement").
 */
export async function personFeedsTier(
  env: Env,
  personId: string,
  fresh = false,
): Promise<PersonFeedsTier> {
  const client = subscriptionClientOf(env, 'liveplanner.app');
  if (!client.enabled) return null;
  const owner = personScope(personId);
  if (!isOwnerScope(owner)) return null;
  if (fresh) client.forget(owner);
  const entitlement = await client.entitlement(owner);
  return entitlement === null ? null : { included: entitlement.limits.calendarFeeds, owner };
}

/** A paused feed's answer: the calendar's name kept, no events, so a calendar app polling it shows nothing and raises
 *  no error. */
export function pausedRead(name: string): FeedRead {
  console.info('[calendar-feed] paused', { reason: 'tier' });
  return { name, events: [], truncated: false };
}
