// A calendar feed link's fetch as the plan's room answers it (docs/specs/026-plan/calendar-feed.md "How it answers"):
// one RPC, two calls. First the feed a token's hash names; then, once the worker has checked the person's access,
// the feed's calendar, paused while the plan's owner has no calendar feeds ("Tiers"). The worker's client
// (plan-client.ts) names them as two calls.

import { tierOn } from '../plan-room/tier/plan-tier';
import type { PlanEnv } from '../types';
import { feedEventsOf, type FeedRead } from './feed-events';
import { calendarFeedOf, type CalendarFeed } from './feed-store';
import { pausedRead, planFeedsIncluded } from './feed-tier';

export type FeedRoomCall =
  { kind: 'feed'; tokenHash: string } | { kind: 'events'; feed: CalendarFeed; now: number };

export type FeedRoomAnswer = CalendarFeed | FeedRead | null;

export function answerFeedCall(
  env: PlanEnv,
  planId: string,
  call: FeedRoomCall,
): Promise<FeedRoomAnswer> {
  return call.kind === 'feed'
    ? calendarFeedOf(env, planId, call.tokenHash)
    : eventsOf(env, planId, call.feed, call.now);
}

// The feed's calendar, or, while the plan's owner's tier has no calendar feeds (Pro on, the owner on Free), the same
// calendar paused: its name, no events (calendar-feed.md "Tiers"). Nothing about the feed changes, so Pro brings it
// back as it was on the next fetch.
async function eventsOf(
  env: PlanEnv,
  planId: string,
  feed: CalendarFeed,
  now: number,
): Promise<FeedRead | null> {
  if (planFeedsIncluded(await tierOn(env))) return feedEventsOf(env, planId, feed, now);
  const plan = await env.PLAN_DB.prepare('SELECT name FROM plan WHERE id = ?')
    .bind(planId)
    .first<{ name: string }>();
  return plan ? pausedRead(plan.name) : null;
}
