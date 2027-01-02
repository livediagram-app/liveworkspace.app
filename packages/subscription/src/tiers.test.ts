import { describe, expect, it } from 'vitest';
import {
  isPerMemberLimit,
  isTier,
  firstTierWith,
  limitReached,
  limitsFor,
  PER_MEMBER_LIMITS,
  readTier,
  seatsFor,
  TIER_LIMITS,
  TIER_NAMES,
  TIERS,
} from './tiers';

const MB = 1_000_000;
const GB = 1000 * MB;
const MINUTE = 60_000;

describe('the tiers', () => {
  it('are Free and Pro', () => {
    expect(TIERS).toEqual(['free', 'pro']);
    expect(TIER_NAMES).toEqual({ free: 'Free', pro: 'Pro' });
    expect(isTier('pro')).toBe(true);
    for (const value of ['team', 'Pro', 'legacy', '', null, 1]) expect(isTier(value)).toBe(false);
  });

  it('read a stored team tier as Pro, and nothing else as one', () => {
    expect(readTier('team')).toBe('pro');
    expect(readTier('pro')).toBe('pro');
    expect(readTier('free')).toBe('free');
    for (const value of ['Team', '', null, undefined, 1]) expect(readTier(value)).toBeNull();
  });

  it("hold the spec's limits, number for number", () => {
    expect(TIER_LIMITS.free).toEqual({
      spaceMembers: 5,
      automationRunsPerMonth: 250,
      emailToBoardPerMonth: 100,
      formResponsesPerMonth: 100,
      publicRoadmaps: 0,
      publicKnowledgebases: 0,
      calendarFeeds: false,
      customDomains: false,
      driveSync: false,
      githubDiagrams: false,
      readerInsights: false,
      personReviews: 2,
      ownRatingScale: false,
      aiCreditsPerMonth: 50,
      imageStorageBytes: 500 * MB,
      fileMaxBytes: 50 * 1024 * 1024,
      imageMaxBytes: 25 * MB,
      historyDays: 7,
      trashDays: 7,
      walkthroughMaxMs: 5 * MINUTE,
      walkthroughsStored: 5,
      callMinutesPerMonth: 1000,
      aiKnowledgeHistoryDays: 30,
      ownAiKey: true,
    });
    expect(TIER_LIMITS.pro).toEqual({
      spaceMembers: null,
      automationRunsPerMonth: 2000,
      emailToBoardPerMonth: null,
      formResponsesPerMonth: 500,
      publicRoadmaps: null,
      publicKnowledgebases: null,
      calendarFeeds: true,
      customDomains: true,
      driveSync: true,
      githubDiagrams: true,
      readerInsights: true,
      personReviews: null,
      ownRatingScale: true,
      aiCreditsPerMonth: 300,
      imageStorageBytes: 5 * GB,
      fileMaxBytes: 50 * 1024 * 1024,
      imageMaxBytes: 25 * MB,
      historyDays: null,
      trashDays: 30,
      walkthroughMaxMs: 30 * MINUTE,
      walkthroughsStored: 250,
      callMinutesPerMonth: 2000,
      aiKnowledgeHistoryDays: 365,
      ownAiKey: true,
    });
  });

  it('pool every account-wide count per member, and nothing else', () => {
    expect(PER_MEMBER_LIMITS).toEqual([
      'automationRunsPerMonth',
      'formResponsesPerMonth',
      'aiCreditsPerMonth',
      'imageStorageBytes',
      'callMinutesPerMonth',
    ]);
    expect(isPerMemberLimit('aiCreditsPerMonth')).toBe(true);
    expect(isPerMemberLimit('spaceMembers')).toBe(false);
    expect(isPerMemberLimit('emailToBoardPerMonth')).toBe(false);
    expect(isPerMemberLimit('imageStorageBytes')).toBe(true);
    expect(isPerMemberLimit('imageMaxBytes')).toBe(false);
  });

  it("count a space's seats as its members, 1 for one nobody else is in, with no most", () => {
    expect(seatsFor(0)).toBe(1);
    expect(seatsFor(1)).toBe(1);
    expect(seatsFor(2)).toBe(2);
    expect(seatsFor(7.9)).toBe(7);
    expect(seatsFor(201)).toBe(201);
    expect(seatsFor(5000)).toBe(5000);
    expect(seatsFor(-4)).toBe(1);
    expect(seatsFor(Number.NaN)).toBe(1);
    expect(seatsFor(Number.POSITIVE_INFINITY)).toBe(1);
  });

  it("multiply Pro's pooled limits by the space's seats, and Free's never", () => {
    expect(limitsFor('free')).toBe(TIER_LIMITS.free);
    expect(limitsFor('free', 40)).toBe(TIER_LIMITS.free);
    expect(limitsFor('pro')).toEqual(TIER_LIMITS.pro);
    expect(limitsFor('pro', 2)).toMatchObject({
      automationRunsPerMonth: 4000,
      formResponsesPerMonth: 1000,
      aiCreditsPerMonth: 600,
      imageStorageBytes: 10 * GB,
      callMinutesPerMonth: 4000,
    });
    // Past the 200 a team was once capped at.
    const large = limitsFor('pro', 250);
    expect(large).toMatchObject({
      automationRunsPerMonth: 500_000,
      formResponsesPerMonth: 125_000,
      aiCreditsPerMonth: 75_000,
      imageStorageBytes: 1250 * GB,
      callMinutesPerMonth: 500_000,
    });
    // Nothing else grows with seats.
    const { pro } = TIER_LIMITS;
    expect({
      ...large,
      automationRunsPerMonth: pro.automationRunsPerMonth,
      formResponsesPerMonth: pro.formResponsesPerMonth,
      aiCreditsPerMonth: pro.aiCreditsPerMonth,
      imageStorageBytes: pro.imageStorageBytes,
      callMinutesPerMonth: pro.callMinutesPerMonth,
    }).toEqual(pro);
  });

  it('say when a limit is reached, unlimited never running out', () => {
    expect(limitReached(9, 10)).toBe(false);
    expect(limitReached(10, 10)).toBe(true);
    expect(limitReached(0, 0)).toBe(true);
    expect(limitReached(1e9, null)).toBe(false);
  });
});

describe('the first tier that includes a limit', () => {
  it('is Pro for one Free leaves out, and Free for one every tier has', () => {
    expect(firstTierWith('publicRoadmaps')).toBe('pro');
    expect(firstTierWith('publicKnowledgebases')).toBe('pro');
    expect(firstTierWith('spaceMembers')).toBe('free');
    expect(firstTierWith('ownAiKey')).toBe('free');
    expect(firstTierWith('driveSync')).toBe('pro');
    expect(firstTierWith('githubDiagrams')).toBe('pro');
    expect(firstTierWith('calendarFeeds')).toBe('pro');
    expect(firstTierWith('customDomains')).toBe('pro');
    expect(firstTierWith('readerInsights')).toBe('pro');
  });

  it('falls back to Pro for a limit no tier includes', () => {
    const was = TIERS.map((tier) => TIER_LIMITS[tier].publicRoadmaps);
    for (const tier of TIERS) TIER_LIMITS[tier].publicRoadmaps = 0;
    try {
      expect(firstTierWith('publicRoadmaps')).toBe('pro');
    } finally {
      TIERS.forEach((tier, i) => (TIER_LIMITS[tier].publicRoadmaps = was[i]!));
    }
  });
});

describe('Largest File and a picture’s own ceiling apart from the table', () => {
  it('are the same numbers the table holds, and a picture’s ceiling is the most any tier takes', async () => {
    const { FILE_MAX_BYTES, IMAGE_MAX_BYTES, IMAGE_MAX_BYTES_ANY_TIER } =
      await import('./image-sizes');
    for (const limits of Object.values(TIER_LIMITS)) {
      expect(limits.fileMaxBytes).toBe(FILE_MAX_BYTES);
      expect(limits.imageMaxBytes).toBe(IMAGE_MAX_BYTES);
    }
    expect(IMAGE_MAX_BYTES_ANY_TIER).toBe(
      Math.max(...Object.values(TIER_LIMITS).map((limits) => limits.imageMaxBytes)),
    );
  });
});
