// What changed when a paid tier ended (subscription.md "You're Back on Free"): a team's pooled figures are each
// member's, so the sentence says so rather than passing one member's figure off as the team's.
import { GARDEN, ME, summary } from '@liveworkspace/subscription-ui/testing';
import { describe, expect, it } from 'vitest';
import { lapsedChanges } from './copy';

const what = (changes: ReturnType<typeof lapsedChanges>, key: string) =>
  changes.find((change) => change.key === key)?.what;

describe('lapsedChanges', () => {
  it('says a team’s pooled limits, Image Storage among them, were a member’s', () => {
    const changes = lapsedChanges(summary(GARDEN, 'free'), 'team');
    expect(what(changes, 'images')).toBe(
      '500 MB again, down from 25 GB a member. Every image stays.',
    );
    expect(what(changes, 'rules')).toContain('down from unlimited.');
  });

  it('says a person’s Pro figures as they were', () => {
    const changes = lapsedChanges(summary(ME, 'free'), 'pro');
    expect(what(changes, 'images')).toBe('500 MB again, down from 25 GB. Every image stays.');
  });

  // Work Tracker 1582.
  it('says the Trash keeps 7 days from now on, and what is there keeps its date', () => {
    const changes = lapsedChanges(summary(ME, 'free'), 'pro');
    expect(what(changes, 'trash')).toBe(
      'What you delete from now on waits 7 days in the Trash, down from 30 days. Everything already there keeps the date it shows.',
    );
  });

  it('leaves the Trash out when the service sends no Trash limit', () => {
    const old = summary(ME, 'free');
    const limits = { ...old.limits, trashDays: undefined as unknown as number };
    expect(what(lapsedChanges({ ...old, limits }, 'pro'), 'trash')).toBeUndefined();
  });

  // Work Tracker 1666.
  it('says calendar links are paused, nothing deleted, while the tier has no calendar feeds', () => {
    const changes = lapsedChanges(summary(ME, 'free'), 'pro');
    expect(changes.find((change) => change.key === 'calendar')).toEqual({
      key: 'calendar',
      name: 'Subscribe to Calendar',
      what: 'Calendar links show no cards until Pro is back. Every link stays, with its options.',
      state: 'Paused',
      waiting: false,
    });
    const pro = summary(ME, 'pro');
    expect(what(lapsedChanges(pro, 'pro'), 'calendar')).toBeUndefined();
  });

  // Work Tracker 1973.
  it('says a team’s Google Drive sync is paused, its folder kept, and says nothing of it for a person', () => {
    const changes = lapsedChanges(summary(GARDEN, 'free'), 'team');
    expect(changes.find((change) => change.key === 'drive')).toEqual({
      key: 'drive',
      name: 'Team Google Drive Sync',
      what: 'Nothing more is copied to the team’s Google Drive folder until Pro for Teams is back. The connection, the folder and every file in it stay.',
      state: 'Paused',
      waiting: false,
    });
    expect(what(lapsedChanges(summary(ME, 'free'), 'pro'), 'drive')).toBeUndefined();
    expect(what(lapsedChanges(summary(GARDEN, 'team'), 'team'), 'drive')).toBeUndefined();
  });

  // Work Tracker 1933, 1971: Free has the last 7 days, so it is a lower limit, not a pause.
  it('says Reader Insights shows the last 7 days, what was recorded on Pro kept, while the tier lacks the longer history', () => {
    const change = lapsedChanges(summary(ME, 'free'), 'pro').find(
      (c) => c.key === 'reader-insights',
    );
    expect(change?.what).toBe(
      'Shared documents show readers from the last 7 days. Readers recorded on Pro are kept for 180 days and show again when Pro is back.',
    );
    expect(change?.state).toBe('Lower Limit');
    expect(what(lapsedChanges(summary(GARDEN, 'free'), 'team'), 'reader-insights')).toBe(
      'Shared documents show readers from the last 7 days. Readers recorded on Pro for Teams are kept for 180 days and show again when Pro for Teams is back.',
    );
    expect(what(lapsedChanges(summary(ME, 'pro'), 'pro'), 'reader-insights')).toBeUndefined();
  });
});
