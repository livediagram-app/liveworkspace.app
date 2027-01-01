// Whether the owner's tier has calendar feeds (docs/specs/026-plan/calendar-feed.md "Where it lives", "Tiers"), as
// the person's own subscription read already holds it, for the Tools row's Pro mark: nothing is fetched for it. The api
// decides; this only shows what the service said. Type imports only, so the first load carries nothing more. Pure.

import type { SubscriptionLoad } from '@liveworkspace/subscription-ui';

/** The scope whose tier a plan's feed follows: the team's for a team's plan, else the person's own (only a plan's
 *  owner has a feed of a plan outside a team). Null for nobody signed in. */
export function planFeedOwner(teamId: string | null, accountUserId: string | null): string | null {
  if (teamId) return `t:${teamId}`;
  return accountUserId ? `p:${accountUserId}` : null;
}

/**
 * Whether the owner's tier has calendar feeds, as the person's own subscription read holds it: their own summary
 * for their plan or My Work, the team's for a team's plan. Null while it is not known (Pro off, signed out, still
 * loading, a team they are not in, a service that has not said): no mark is drawn on a guess.
 */
export function feedsIncludedIn(load: SubscriptionLoad, owner: string | null): boolean | null {
  if (load.status !== 'ready' || !owner) return null;
  const { personal, teams } = load.me;
  // The person named is the reader: their own space, whatever it is called by now.
  const summary =
    owner.startsWith('p:') || personal.owner === owner
      ? personal
      : teams.find((t) => t.owner === owner);
  const included: unknown = summary?.limits.calendarFeeds;
  return typeof included === 'boolean' ? included : null;
}
