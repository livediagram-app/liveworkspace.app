import { describe, expect, it } from 'vitest';
import {
  formatAmount,
  formatBytes,
  formatDays,
  formatTierLimit,
  formatUsage,
  LIMIT_GROUPS,
  LIMIT_ROWS,
  limitRow,
  ROW_APPS,
  rowAppsName,
  UNSHOWN_LIMIT_ROWS,
} from './rows';
import { TIER_LIMITS, type LimitKey } from './tiers';

describe('the comparison', () => {
  it('has one row for every limit, each in a known group', () => {
    const rows = [...LIMIT_ROWS, ...UNSHOWN_LIMIT_ROWS];
    expect(rows.map((row) => row.key).sort()).toEqual(Object.keys(TIER_LIMITS.free).sort());
    for (const row of rows) {
      expect(LIMIT_GROUPS).toContain(row.group);
      expect(row.info.length, row.key).toBeGreaterThan(0);
      for (const point of row.info) expect(point.endsWith('.'), `${row.key}: ${point}`).toBe(true);
    }
    expect(new Set(LIMIT_ROWS.map((row) => row.group))).toEqual(new Set(LIMIT_GROUPS));
  });

  it('finds a row by its limit, and says so when there is none', () => {
    expect(limitRow('spaceMembers').label).toBe('Members in a Space');
    expect(() => limitRow('nothing' as LimitKey)).toThrow('No comparison row for nothing');
  });

  it('shows File Storage and Largest File, and never a picture’s own ceiling', () => {
    expect(limitRow('imageStorageBytes').label).toBe('File Storage');
    expect(limitRow('fileMaxBytes').label).toBe('Largest File');
    expect(LIMIT_ROWS.some((row) => row.key === 'imageMaxBytes')).toBe(false);
    expect(limitRow('imageMaxBytes').unit).toBe('bytes');
    // The same on every tier, so left out of the comparison.
    expect(limitRow('fileMaxBytes').compared).toBe(false);
  });

  it('writes bytes in decimal units', () => {
    expect(formatBytes(500_000_000)).toBe('500 MB');
    expect(formatBytes(5_000_000)).toBe('5 MB');
    expect(formatBytes(50_000_000_000)).toBe('50 GB');
    expect(formatBytes(1_500_000_000)).toBe('1.5 GB');
    expect(formatBytes(0)).toBe('0 MB');
  });

  it('writes days, and whole years as years', () => {
    expect(formatDays(1)).toBe('1 day');
    expect(formatDays(7)).toBe('7 days');
    expect(formatDays(30)).toBe('30 days');
    expect(formatDays(365)).toBe('1 year');
    expect(formatDays(730)).toBe('2 years');
    expect(formatDays(0)).toBe('0 days');
    expect(formatDays(1200)).toBe('1,200 days');
  });

  it("writes an amount in its row's unit", () => {
    expect(formatAmount(limitRow('automationRunsPerMonth'), 10_000)).toBe('10,000');
    expect(formatAmount(limitRow('imageStorageBytes'), 250_000_000_000)).toBe('250 GB');
    expect(formatAmount(limitRow('historyDays'), 7)).toBe('7 days');
    expect(formatAmount(limitRow('walkthroughMaxMs'), 30 * 60_000)).toBe('30 minutes');
  });

  it('writes each cell of the comparison', () => {
    const cell = (key: LimitKey, tier: 'free' | 'pro') => formatTierLimit(limitRow(key), tier);
    expect(cell('automationRunsPerMonth', 'free')).toBe('250 a month');
    expect(cell('automationRunsPerMonth', 'pro')).toBe('2,000 a member');
    expect(cell('emailToBoardPerMonth', 'free')).toBe('100 a month');
    expect(cell('emailToBoardPerMonth', 'pro')).toBe('Unlimited');
    expect(cell('spaceMembers', 'free')).toBe('Up to 5');
    expect(cell('spaceMembers', 'pro')).toBe('Unlimited');
    expect(cell('formResponsesPerMonth', 'pro')).toBe('500 a member');
    expect(cell('callMinutesPerMonth', 'free')).toBe('1,000 a month');
    expect(cell('callMinutesPerMonth', 'pro')).toBe('2,000 a member');
    expect(cell('formResponsesPerMonth', 'free')).toBe('100 a month');
    expect(cell('publicRoadmaps', 'free')).toBe('Not included');
    expect(cell('publicKnowledgebases', 'free')).toBe('Not included');
    expect(cell('publicKnowledgebases', 'pro')).toBe('Unlimited');
    expect(cell('aiCreditsPerMonth', 'pro')).toBe('300 a member');
    expect(cell('imageStorageBytes', 'pro')).toBe('5 GB a member');
    expect(cell('walkthroughsStored', 'pro')).toBe('250');
    expect(cell('imageStorageBytes', 'free')).toBe('500 MB');
    // 50 x 1,024 x 1,024 bytes, said as 50 and not 52.
    expect(cell('fileMaxBytes', 'free')).toBe('50 MB');
    expect(cell('fileMaxBytes', 'pro')).toBe('50 MB');
    expect(cell('imageMaxBytes', 'pro')).toBe('25 MB');
    expect(cell('historyDays', 'free')).toBe('7 days');
    expect(cell('historyDays', 'pro')).toBe('Unlimited');
    expect(cell('walkthroughMaxMs', 'free')).toBe('5 minutes');
    expect(cell('aiKnowledgeHistoryDays', 'pro')).toBe('1 year');
    expect(cell('ownAiKey', 'free')).toBe('Free');
    expect(cell('calendarFeeds', 'free')).toBe('Not included');
    expect(cell('calendarFeeds', 'pro')).toBe('Included');
    expect(cell('customDomains', 'free')).toBe('Not included');
    expect(cell('customDomains', 'pro')).toBe('Included');
    expect(cell('driveSync', 'free')).toBe('Not included');
    expect(cell('driveSync', 'pro')).toBe('Included');
    expect(cell('githubDiagrams', 'free')).toBe('Not included');
    expect(cell('githubDiagrams', 'pro')).toBe('Included');
    expect(cell('personReviews', 'free')).toBe('2 for each person');
    expect(cell('personReviews', 'pro')).toBe('Unlimited');
    // Work Tracker 1971: every tier has the last 7 days, Pro the longer history.
    expect(cell('readerInsights', 'free')).toBe('Last 7 days');
    expect(cell('readerInsights', 'pro')).toBe('180 days');
  });

  it('words a limit a tier does not include, should one come back', () => {
    const was = {
      credits: TIER_LIMITS.free.aiCreditsPerMonth,
      own: TIER_LIMITS.free.ownAiKey,
    };
    TIER_LIMITS.free.aiCreditsPerMonth = 0;
    TIER_LIMITS.free.ownAiKey = false;
    try {
      expect(formatTierLimit(limitRow('aiCreditsPerMonth'), 'free')).toBe('Not included');
      expect(formatTierLimit(limitRow('ownAiKey'), 'free')).toBe('Not included');
    } finally {
      TIER_LIMITS.free.aiCreditsPerMonth = was.credits;
      TIER_LIMITS.free.ownAiKey = was.own;
    }
  });

  it('names livemanage’s reviews for what they are, and has no row for a rating scale', () => {
    expect(limitRow('personReviews').label).toBe('Performance Reviews');
    const livemanageOnly = LIMIT_ROWS.filter((row) => row.apps.join() === 'livemanage');
    expect(livemanageOnly.map((row) => row.key)).toEqual(['personReviews']);
  });

  it('writes usage against a limit, or alone against none', () => {
    expect(formatUsage(limitRow('walkthroughsStored'), 42, 250)).toBe('42 of 250');
    expect(formatUsage(limitRow('imageStorageBytes'), 120_000_000, 500_000_000)).toBe(
      '120 MB of 500 MB',
    );
    expect(formatUsage(limitRow('publicRoadmaps'), 14, null)).toBe('14');
  });

  it('Automation Runs is every app’s, counted over the account, and there is no Webhook Deliveries or Automation Rules row', () => {
    expect(limitRow('automationRunsPerMonth').apps).toEqual(ROW_APPS);
    expect(limitRow('automationRunsPerMonth').info).toContain(
      'Counted across all your items, in every app.',
    );
    for (const gone of ['Webhook Deliveries', 'Automation Rules'])
      expect(LIMIT_ROWS.some((row) => row.label === gone)).toBe(false);
  });

  it('names each row’s apps, every one in ROW_APPS order, never liveworkspace', () => {
    for (const row of LIMIT_ROWS) {
      expect(row.apps.length, row.key).toBeGreaterThan(0);
      expect([...row.apps], row.key).toEqual(ROW_APPS.filter((app) => row.apps.includes(app)));
    }
    expect(limitRow('walkthroughMaxMs').apps).not.toContain('livehuddle');
    expect(limitRow('aiCreditsPerMonth').apps).toEqual(ROW_APPS);
    expect(rowAppsName(ROW_APPS)).toBe('Every app');
    expect(rowAppsName(['liveknowledge'])).toBe('liveknowledge');
    expect(rowAppsName(['livediagram', 'liveplanner'])).toBe('livediagram and liveplanner');
    expect(rowAppsName(limitRow('aiCreditsPerMonth').apps)).toBe('Every app');
    expect(rowAppsName(limitRow('walkthroughMaxMs').apps)).toBe('Every app but livehuddle');
  });
});
