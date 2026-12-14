import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CalendarFeedIssueResponse,
  CalendarFeedNeedsPro,
  CalendarFeedResponse,
} from '@liveplanner/api-schema';
import { DAY_MS, type Item } from '@liveplanner/items';
import {
  automationWorld,
  USER,
  type AutomationWorld,
} from '../plan-room/automations/test-automation-world';
import { endRepeatWorld, OWNER } from '../plan-room/test-repeat-world';
import { fakeSubscription, setPlanOwner, type FakeSubscription } from '../plan-room/tier/test-tier';
import { answerFeedCall } from '../calendar/feed-room';
import type { FeedRead } from '../calendar/feed-events';
import { calendarFeedFor, calendarFeedOf } from '../calendar/feed-store';
import { feedTokenHash } from '../calendar/feed-token';
import { insertItems } from '../db/items';
import type { PlanEnv } from '../types';

// Calendar feeds are Pro's (docs/specs/026-plan/calendar-feed.md "Tiers"): with Pro on, the plan's OWNER's tier (the
// team's for a team's plan) decides on the server whether a feed may be made, and a feed made earlier answers paused
// (its name, no events) while the owner is on Free, in full again once they have Pro. Changing or turning off a feed is
// never refused by a tier. With Pro off nothing is said and nothing is asked.
vi.mock(
  '../auth/accounts',
  async () => (await import('../plan-room/test-accounts-mock')).accountsMock,
);

const ME = `p:${OWNER}`;
const ALL = { typeIds: null, mine: false, includeDone: false };
const today = new Date(Math.floor(Date.now() / DAY_MS) * DAY_MS).toISOString().slice(0, 10);
const tokenOf = (path: string) => /\/(lpf_[A-Za-z0-9_-]{43})\.ics$/.exec(path)![1]!;

let w: AutomationWorld;
let fake: FakeSubscription;

const world = async (tiers?: Record<string, 'free' | 'pro' | 'team'>) => {
  fake = fakeSubscription(tiers ?? {});
  w = await automationWorld('A', tiers ? { pro: fake } : {});
};
const planEnv = (): PlanEnv => w.plans.get('A')!.room.requireEnv();
const plan = () => w.plans.get('A')!;
const read = async () =>
  (await w.as('owner', 'GET', '/calendar-feed')).json<CalendarFeedResponse>();
const make = (body: Record<string, unknown> = ALL) => w.as('owner', 'POST', '/calendar-feed', body);
// What the feed's link answers, as the plan's room reads it for the worker.
const events = async (token: string): Promise<FeedRead | null> => {
  const feed = await calendarFeedOf(planEnv(), 'A', await feedTokenHash(token));
  return (await answerFeedCall(planEnv(), 'A', {
    kind: 'events',
    feed: feed!,
    now: Date.now(),
  })) as FeedRead | null;
};
// Past the minute the room's tier keeps what the service said.
const aMinuteOn = () => vi.setSystemTime(Date.now() + 61_000);

const dated: Item = {
  id: 'c1',
  type: 'task',
  key: 1,
  rank: 'a1',
  fields: { title: 'Launch', due: today },
  rev: 1,
  createdAt: 10,
  updatedAt: 20,
  createdBy: { id: 'p', name: 'Ada', color: '#123456' },
  updatedBy: { id: 'p', name: 'Ada', color: '#123456' },
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  endRepeatWorld();
});

describe('with Pro off', () => {
  it('makes a feed, says nothing of a tier and asks nothing', async () => {
    await world();
    expect(await read()).not.toHaveProperty('included');
    expect((await make()).status).toBe(201);
    const body = await read();
    expect(body.owner).toBeUndefined();
    expect(body.feed).not.toBeNull();
    expect(fake.calls).toEqual([]);
  });
});

describe('with Pro on', () => {
  it('refuses a Free owner’s feed on the server, says so on GET, and makes nothing', async () => {
    await world({});
    expect(await read()).toMatchObject({ included: false, owner: ME, feed: null });
    const refused = await make({ ...ALL, tier: 'pro', included: true });
    expect(refused.status).toBe(403);
    expect(refused.headers.get('Cache-Control')).toBe('no-store');
    expect(await refused.json<CalendarFeedNeedsPro>()).toEqual({
      error: 'calendar_feed_needs_pro',
      limit: 'calendarFeeds',
      included: false,
      owner: ME,
    });
    expect(await calendarFeedFor(planEnv(), 'A', USER)).toBeNull();
    // Turning off what is not there is never refused.
    expect((await w.as('owner', 'DELETE', '/calendar-feed')).status).toBe(204);
  });

  it('makes a Pro owner’s feed, and a team member’s on a Pro for Teams plan', async () => {
    await world({ [ME]: 'pro', 't:team_1': 'team' });
    expect(await read()).toMatchObject({ included: true, owner: ME });
    expect((await make()).status).toBe(201);
    setPlanOwner(plan().db, 'A', OWNER, 'team_1');
    aMinuteOn();
    const team = await (await w.as('team', 'GET', '/calendar-feed')).json<CalendarFeedResponse>();
    expect(team).toMatchObject({ included: true, owner: 't:team_1' });
    expect((await w.as('team', 'POST', '/calendar-feed', ALL)).status).toBe(201);
  });

  it('follows a team’s plan’s team, never the person’s own Pro', async () => {
    await world({ [ME]: 'pro', [`p:${USER}`]: 'pro' });
    setPlanOwner(plan().db, 'A', OWNER, 'team_1');
    const said = await (await w.as('team', 'GET', '/calendar-feed')).json<CalendarFeedResponse>();
    expect(said).toMatchObject({ included: false, owner: 't:team_1' });
    expect((await w.as('team', 'POST', '/calendar-feed', ALL)).status).toBe(403);
  });

  it('holds a guest’s plan to Free, names no owner and never asks the service', async () => {
    await world({});
    setPlanOwner(plan().db, 'A', 'guest_abc');
    const said = await read();
    expect(said).toMatchObject({ included: false, guest: true });
    expect(said.owner).toBeUndefined();
    expect(await (await make()).json()).toMatchObject({ guest: true, included: false });
    expect(fake.calls).toEqual([]);
  });

  it('makes the feed straight after an upgrade: a refusal asks for the owner’s limits again first', async () => {
    await world({});
    expect((await read()).included).toBe(false);
    fake.set(ME, 'pro');
    // Within the minute the room remembers Free; the refusal's own recheck finds Pro.
    vi.setSystemTime(Date.now() + 6_000);
    expect((await make()).status).toBe(201);
  });

  it('pauses a feed while its owner is on Free, keeps it, and answers in full again with Pro', async () => {
    await world({ [ME]: 'pro' });
    await insertItems(planEnv(), 'A', [dated]);
    const made = await (await make()).json<CalendarFeedIssueResponse>();
    const token = tokenOf(made.path);
    const full = await events(token);
    expect(full?.events.map((e) => e.summary)).toEqual([expect.stringContaining('Launch')]);

    // Pro lapses: the same link answers the calendar by name with no events, and the feed is kept as it was.
    fake.set(ME, 'free');
    aMinuteOn();
    const paused = await events(token);
    expect(paused).toEqual({ name: full!.name, events: [], truncated: false });
    expect(await read()).toMatchObject({ included: false, feed: { includeDone: false } });
    // Its options may still change, and it may be turned off: neither asks the tier.
    const changed = await w.as('owner', 'PUT', '/calendar-feed', { ...ALL, includeDone: true });
    expect(changed.status).toBe(200);
    // Reset Link makes a new link, so it is refused like Make, and the link it has stays.
    expect((await make()).status).toBe(403);
    expect(await calendarFeedOf(planEnv(), 'A', await feedTokenHash(token))).toMatchObject({
      includeDone: true,
    });

    // Pro again: the same link answers in full, with nothing set up again.
    fake.set(ME, 'pro');
    aMinuteOn();
    expect(await events(token)).toEqual(full);
    expect((await w.as('owner', 'DELETE', '/calendar-feed')).status).toBe(204);
  });

  it('answers a paused feed of a plan that has gone as any gone plan: no calendar', async () => {
    await world({ [ME]: 'pro' });
    const token = tokenOf((await (await make()).json<CalendarFeedIssueResponse>()).path);
    const feed = await calendarFeedOf(planEnv(), 'A', await feedTokenHash(token));
    fake.set(ME, 'free');
    aMinuteOn();
    plan().db.prepare('DELETE FROM plan WHERE id = ?').run('A');
    expect(
      await answerFeedCall(planEnv(), 'A', { kind: 'events', feed: feed!, now: 1 }),
    ).toBeNull();
  });
});
