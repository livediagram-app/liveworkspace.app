// What changed when a space's Pro ended (subscription.md "You're Back on Free"): Pro's pooled figures are each member's,
// so the sentence says so rather than passing one member's figure off as the space's.
import { spacesOf } from '@liveworkspace/subscription-ui';
import {
  GARDEN,
  ME,
  meResponse,
  personal,
  summary,
  team,
} from '@liveworkspace/subscription-ui/testing';
import { describe, expect, it } from 'vitest';
import { lapsedChanges, spaceStanding } from './copy';

const mine = (tier: 'free' | 'pro' = 'free') => ({
  summary: { ...summary(ME, tier), members: 1 },
  members: 1,
  mine: true,
  name: 'My Work',
});
const garden = (tier: 'free' | 'pro' = 'free', members = 3) => ({
  summary: { ...summary(GARDEN, tier), members },
  members,
  mine: false,
  name: 'Garden',
});

const what = (changes: ReturnType<typeof lapsedChanges>, key: string) =>
  changes.find((change) => change.key === key)?.what;

describe('lapsedChanges', () => {
  it('says Pro’s pooled limits, Image Storage among them, were a member’s', () => {
    for (const space of [mine(), garden()]) {
      const changes = lapsedChanges(space);
      expect(what(changes, 'images')).toBe(
        '500 MB again, down from 5 GB a member. Every image stays.',
      );
      expect(what(changes, 'runs')).toContain('down from 2,000 a member.');
      // Rules have no limit on either plan now.
      expect(what(changes, 'rules')).toBeUndefined();
    }
    expect(what(lapsedChanges(garden()), 'runs')).toContain('across all the space’s items');
    expect(what(lapsedChanges(mine()), 'runs')).toContain('across all My Work’s items');
  });

  // Work Tracker 2069.
  it('says nobody leaves, and that nobody can be added while over 5', () => {
    const find = (members: number) =>
      lapsedChanges(garden('free', members)).find((change) => change.key === 'members');
    expect(find(8)).toMatchObject({
      name: 'Members in a Space',
      what: '8 members, and Free holds 5. Everyone stays, with all their work; you can’t add anyone until there is room or Pro is back.',
      waiting: true,
    });
    expect(find(3)).toMatchObject({
      what: 'Up to 5 again. Everyone stays, with all their work.',
      waiting: false,
    });
  });

  // Work Tracker 1582.
  it('says the Trash keeps 7 days from now on, and what is there keeps its date', () => {
    const changes = lapsedChanges(mine());
    expect(what(changes, 'trash')).toBe(
      'What you delete from now on waits 7 days in the Trash, down from 30 days. Everything already there keeps the date it shows.',
    );
  });

  it('leaves the Trash out when the service sends no Trash limit', () => {
    const old = summary(ME, 'free');
    const limits = { ...old.limits, trashDays: undefined as unknown as number };
    expect(
      what(lapsedChanges({ ...mine(), summary: { ...old, limits, members: 1 } }), 'trash'),
    ).toBeUndefined();
  });

  // Work Tracker 1666.
  it('says calendar links are paused, nothing deleted, while the tier has no calendar feeds', () => {
    const changes = lapsedChanges(mine());
    expect(changes.find((change) => change.key === 'calendar')).toEqual({
      key: 'calendar',
      name: 'Subscribe to Calendar',
      what: 'Calendar links show no cards until Pro is back. Every link stays, with its options.',
      state: 'Paused',
      waiting: false,
    });
    expect(what(lapsedChanges(mine('pro')), 'calendar')).toBeUndefined();
  });

  it('says diagrams kept in GitHub unlock and stay', () => {
    expect(lapsedChanges(garden()).find((change) => change.key === 'github-diagrams')).toEqual({
      key: 'github-diagrams',
      name: 'Diagrams Kept in GitHub',
      what: 'Diagrams a repository kept unlock and stay as they are. They lock again when Pro is back. Files and pull requests on GitHub stay.',
      state: 'Paused',
      waiting: false,
    });
    expect(what(lapsedChanges(mine('pro')), 'github-diagrams')).toBeUndefined();
  });

  // Work Tracker 1973, 2069.
  it('says any space’s Google Drive sync is paused, its folder kept', () => {
    expect(lapsedChanges(garden()).find((change) => change.key === 'drive')).toEqual({
      key: 'drive',
      name: 'Google Drive Sync',
      what: 'Nothing more is copied to the space’s Google Drive folder until Pro is back. The connection, the folder and every file in it stay.',
      state: 'Paused',
      waiting: false,
    });
    expect(what(lapsedChanges(mine()), 'drive')).toContain('My Work’s Google Drive folder');
    expect(what(lapsedChanges(mine('pro')), 'drive')).toBeUndefined();
    expect(what(lapsedChanges(garden('pro')), 'drive')).toBeUndefined();
  });

  // Work Tracker 1933, 1971: Free has the last 7 days, so it is a lower limit, not a pause.
  it('says Reader Insights shows the last 7 days, what was recorded on Pro kept, while the tier lacks the longer history', () => {
    const change = lapsedChanges(mine()).find((c) => c.key === 'reader-insights');
    expect(change?.what).toBe(
      'Shared documents show readers from the last 7 days. Readers recorded on Pro are kept for 180 days and show again when Pro is back.',
    );
    expect(change?.state).toBe('Lower Limit');
    expect(what(lapsedChanges(mine('pro')), 'reader-insights')).toBeUndefined();
  });
});

describe('spaceStanding', () => {
  const me = meResponse({
    personal: personal('pro', { members: 2, seats: 2 }),
    teams: [team(GARDEN, 'Garden', 'admin', 'pro', { seats: 6, paidBy: 'org_1' })],
  });
  const [myWork, paidByOrganisation] = spacesOf(me);

  it('says My Work’s members as any space’s, with no word of who runs it', () => {
    expect(spaceStanding(myWork!, me.prices)).toMatch(/^2 seats · /);
  });

  it('says who the person is in their own space once it is an ordinary one with others in it', () => {
    const line = (role: 'admin' | 'member', members: number) =>
      spaceStanding(
        spacesOf({
          ...me,
          personal: { ...personal('free', { members }), name: 'Ada’s Space', role },
        })[0]!,
        me.prices,
      );
    expect(line('admin', 1)).toMatch(/^Just you · Free/);
    expect(line('admin', 2)).toMatch(/^You’re an admin · 2 members · Free · Pro is/);
    expect(line('member', 2)).toBe('You’re a member · 2 members · Free');
  });

  it('names no price for a space its organisation pays for', () => {
    expect(spaceStanding(paidByOrganisation!, me.prices)).toBe(
      'You’re an admin · 6 seats · Pro · Paid for by its organisation',
    );
  });
});
