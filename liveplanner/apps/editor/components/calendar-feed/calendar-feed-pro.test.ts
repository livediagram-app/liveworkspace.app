// docs/specs/026-plan/calendar-feed.md "Tiers", "What the dialog shows", "Where it lives": the Pro panel's words for
// each person, the api's refusal of a Make read off its 403, and whether the owner's tier has calendar feeds as the
// person's own subscription read holds it (nothing guessed while it is not known).
import { describe, expect, it } from 'vitest';
import { limitsFor } from '@liveworkspace/subscription';
import { meResponse, summary, team } from '@liveworkspace/subscription-ui/testing';
import { PLAIN_VOICE } from '@/components/tier/plan-tier';
import { feedsIncludedIn, planFeedOwner } from './calendar-feed-included';
import { calendarFeedProWords, CalendarFeedNeedsProError, needsProOf } from './calendar-feed-pro';

const OWNER_VOICE = {
  tier: 'Free',
  offer: { tier: 'pro' as const, name: 'Pro' },
  whose: 'yours' as const,
};
const ADMIN_VOICE = {
  tier: 'Free',
  offer: { tier: 'pro' as const, name: 'Pro' },
  whose: 'team' as const,
};

describe('the Pro panel’s words', () => {
  it('offers Pro to the owner and to a space’s admin', () => {
    expect(calendarFeedProWords(false, OWNER_VOICE)).toEqual({
      sentence: 'Subscribe to Calendar comes with Pro.',
      offer: 'Pro keeps this plan’s dates in your calendar.',
    });
    expect(calendarFeedProWords(false, ADMIN_VOICE).offer).toBe(
      'Pro keeps this plan’s dates in your calendar.',
    );
    expect(calendarFeedProWords(false, OWNER_VOICE, true).offer).toBe(
      'Pro keeps your cards in your calendar.',
    );
  });

  it('says a feed made before is paused and nothing is lost, and offers nobody else anything', () => {
    const paused = calendarFeedProWords(true, PLAIN_VOICE);
    expect(paused.sentence).toBe(
      'Subscribe to Calendar comes with Pro, so calendars using this link show no cards for now. Nothing is deleted: it comes back as it was with Pro.',
    );
    expect(paused.offer).toBe('');
  });
});

describe('the api’s refusal', () => {
  it('is read off a 403 calendar_feed_needs_pro, with whose tier it is', async () => {
    const refused = await needsProOf(
      Response.json(
        { error: 'calendar_feed_needs_pro', limit: 'calendarFeeds', owner: 't:team_1' },
        { status: 403 },
      ),
    );
    expect(refused).toBeInstanceOf(CalendarFeedNeedsProError);
    expect(refused).toMatchObject({ owner: 't:team_1', guest: false });
    const guest = await needsProOf(
      Response.json({ error: 'calendar_feed_needs_pro', guest: true }, { status: 403 }),
    );
    expect(guest).toMatchObject({ owner: null, guest: true });
  });

  it('is nothing for any other answer', async () => {
    expect(await needsProOf(Response.json({ error: 'calendar_feed_needs_pro' }))).toBeNull();
    expect(
      await needsProOf(Response.json({ error: 'calendar_feed_needs_member' }, { status: 403 })),
    ).toBeNull();
    expect(await needsProOf(new Response('not json', { status: 403 }))).toBeNull();
  });
});

describe('whether the owner’s tier has calendar feeds', () => {
  const me = meResponse({
    personal: { ...summary('p:user_ada', 'free'), members: 1 },
    teams: [team('t:team_garden', 'Garden', 'member', 'pro')],
  });

  it('follows the team for a team’s plan, else the person', () => {
    expect(planFeedOwner('team_1', 'user_ada')).toBe('t:team_1');
    expect(planFeedOwner(null, 'user_ada')).toBe('p:user_ada');
    expect(planFeedOwner(null, null)).toBeNull();
  });

  it('reads the person’s own summary, or their team’s', () => {
    const ready = { status: 'ready' as const, me };
    expect(feedsIncludedIn(ready, 'p:user_ada')).toBe(false);
    expect(feedsIncludedIn(ready, 't:team_garden')).toBe(true);
    // Their own space once it is an ordinary one, however either names it.
    const own = { ...ready.me.personal, owner: 't:my_user_ada' as const };
    const converted = { ...ready, me: { ...ready.me, personal: own } };
    expect(feedsIncludedIn(converted, 'p:user_ada')).toBe(false);
  });

  it('guesses nothing while it is not known', () => {
    const ready = { status: 'ready' as const, me };
    expect(feedsIncludedIn(ready, 't:team_other')).toBeNull();
    expect(feedsIncludedIn(ready, null)).toBeNull();
    expect(feedsIncludedIn({ status: 'loading' }, 'p:user_ada')).toBeNull();
    expect(feedsIncludedIn({ status: 'off' }, 'p:user_ada')).toBeNull();
    // A service from before calendar feeds were a limit sends none.
    const { calendarFeeds: _gone, ...older } = limitsFor('pro');
    const old = meResponse({
      personal: { ...summary('p:user_ada', 'pro', { limits: older as never }), members: 1 },
    });
    expect(feedsIncludedIn({ status: 'ready', me: old }, 'p:user_ada')).toBeNull();
  });
});
