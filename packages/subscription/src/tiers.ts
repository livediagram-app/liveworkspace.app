// The two tiers and what each allows (liveworkspace/docs/specs/019-subscription/subscription.md "Tiers and
// limits"). Every Worker and page reads its numbers from here, so a limit is written once.
import { TRASH_DAYS_FREE, TRASH_DAYS_PRO } from '@liveworkspace/api-schema/trash';
import { FILE_MAX_BYTES, IMAGE_MAX_BYTES } from './image-sizes';

export const TIERS = ['free', 'pro'] as const;
export type Tier = (typeof TIERS)[number];

export function isTier(value: unknown): value is Tier {
  return TIERS.some((tier) => tier === value);
}

/**
 * A tier as it may be stored or sent: `team`, the tier a team's Pro had until Work Tracker 2069, is Pro. A row written
 * then still holds it, and so may an answer from a Worker deployed before. Null for anything that is no tier.
 */
export function readTier(value: unknown): Tier | null {
  if (value === 'team') return 'pro';
  return isTier(value) ? value : null;
}

export const TIER_NAMES: Record<Tier, string> = {
  free: 'Free',
  pro: 'Pro',
};

const MB = 1000 * 1000;
const GB = 1000 * MB;
const MINUTE_MS = 60 * 1000;

/** A tier's limits as numbers. `null` is unlimited. */
export type Limits = {
  /** The people a space holds, its waiting invitations among them (Work Tracker 2069). Accounts enforces it. */
  spaceMembers: number | null;
  /** Automation runs that did something (a No Match costs nothing), and each message a run sends through a
   *  connection, per owner, per month, over every item in every app (owner, 2026-11-22). */
  automationRunsPerMonth: number;
  /** Emails turned into cards, per owner, per month, over every plan: Free's 100, unlimited on Pro (owner,
   *  2026-12-06). */
  emailToBoardPerMonth: number | null;
  /** Responses an owner's forms take, per month, over every form (owner, 2026-11-22). */
  formResponsesPerMonth: number;
  /** Boards published as public roadmaps at once, per owner. Pro only: Free's 0 (owner, 2026-12-06). */
  publicRoadmaps: number | null;
  /** Knowledgebases published to the web at once, per owner. Pro only: Free's 0 (owner, 2026-12-06). */
  publicKnowledgebases: number | null;
  /** Whether the owner's liveplanner calendar feeds answer (Subscribe to Calendar, a plan's and My Work's). Pro only
   *  (owner, 2026-12-10, Work Tracker 1666): on Free a feed cannot be made, and one made before answers empty. */
  calendarFeeds: boolean;
  /** Whether the owner's livesites sites may answer at a domain of their own (livesites/docs/specs/040-publishing/
   *  custom-domains.md). Pro only: on Free a domain cannot be added, and one added before stays (it follows the site's
   *  owner, and a downgrade takes no site offline). */
  customDomains: boolean;
  /** Whether the space's Google Drive sync runs, My Work's included (liveworkspace/docs/specs/005-drive/drive.md "Pro").
   *  Pro only (Work Tracker 1973 for a team's, 2069 for every space): on Free it can't be connected, and one made before
   *  pauses with nothing in Drive deleted. */
  driveSync: boolean;
  /** Whether a repository may be in charge of the owner's diagrams, which lock and change by pull request (livediagram/
   *  docs/specs/027-repositories/github-diagrams.md "Pro"). Pro only (Thomas, 2026-12-31): on Free none lock, and one
   *  locked before unlocks and stays as it is. */
  githubDiagrams: boolean;
  /** Whether livedocuments records who opened the owner's shared documents and how far they read (Reader Insights).
   *  Every tier records and shows the last 7 days; this is its longer history, 30 days, all time and 180 days kept: Pro
   *  only (Thomas, 2026-12-18, Work Tracker 1933; 2026-12-19, Work Tracker 1971). Free keeps an open 7 days. */
  readerInsights: boolean;
  /** Reviews a person's file in livemanage holds (livemanage/docs/specs/013-workspace/limits.md). */
  personReviews: number | null;
  /** Whether a person's rating scale in livemanage may be the owner's own. On Free, one already in use stays. */
  ownRatingScale: boolean;
  /** One credit is one AI operation, per owner, per month. */
  aiCreditsPerMonth: number;
  /** File Storage: the files uploaded to the Explorer and the pictures in every app, together. The key keeps the name it
   *  is stored under and deployed clients read. */
  imageStorageBytes: number;
  /** Largest File: the most one uploaded file may be, the same on every tier. */
  fileMaxBytes: number;
  /** The most one picture may be, the same on every tier: a technical limit no list shows (rows.ts
   *  `UNSHOWN_LIMIT_ROWS`). */
  imageMaxBytes: number;
  /** How long version history and snapshots are kept. */
  historyDays: number | null;
  /** How long the Trash keeps a deleted item, by the tier of the owner of the space it was deleted from (Work Tracker
   *  1582). Read through `trashDaysOf` (trash-retention.ts), never on its own. */
  trashDays: number;
  walkthroughMaxMs: number;
  walkthroughsStored: number | null;
  /** One person in a call for one minute, per owner, per month. */
  callMinutesPerMonth: number;
  aiKnowledgeHistoryDays: number;
  /** Whether the owner may bring their own AI (a Claude or OpenAI key), which spends no AI credits. Free on every tier
   *  (owner, 2026-11-22). */
  ownAiKey: boolean;
};

export type LimitKey = keyof Limits;

const FREE: Limits = {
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
  fileMaxBytes: FILE_MAX_BYTES,
  imageMaxBytes: IMAGE_MAX_BYTES,
  historyDays: 7,
  trashDays: TRASH_DAYS_FREE,
  walkthroughMaxMs: 5 * MINUTE_MS,
  walkthroughsStored: 5,
  callMinutesPerMonth: 1000,
  aiKnowledgeHistoryDays: 30,
  ownAiKey: true,
};

/** Pro, before its per-member limits are pooled: those hold the figure for ONE member. */
const PRO: Limits = {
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
  fileMaxBytes: FILE_MAX_BYTES,
  imageMaxBytes: IMAGE_MAX_BYTES,
  historyDays: null,
  trashDays: TRASH_DAYS_PRO,
  walkthroughMaxMs: 30 * MINUTE_MS,
  // 250 a person (owner, 2026-12-06), counted not measured: with Pro on no byte cap applies to walkthroughs.
  walkthroughsStored: 250,
  callMinutesPerMonth: 2000,
  aiKnowledgeHistoryDays: 365,
  ownAiKey: true,
};

/** Each tier's limits as the comparison shows them: Pro's per-member limits are for one member. */
export const TIER_LIMITS: Record<Tier, Limits> = { free: FREE, pro: PRO };

/** The limits a Pro space's members share: the figure is per member and the space's seats multiply it. */
export const PER_MEMBER_LIMITS = [
  'automationRunsPerMonth',
  'formResponsesPerMonth',
  'aiCreditsPerMonth',
  'imageStorageBytes',
  'callMinutesPerMonth',
] as const satisfies readonly LimitKey[];

export function isPerMemberLimit(key: LimitKey): boolean {
  return PER_MEMBER_LIMITS.some((pooled) => pooled === key);
}

/** The seats a space is billed and pooled for: its joined members, and 1 for a space nobody else is in. There is no
 *  most. */
export function seatsFor(members: number): number {
  return Math.max(1, Math.floor(Number.isFinite(members) ? members : 0));
}

/** A tier's limits as a space gets them: Pro's per-member limits already multiplied by its seats. */
export function limitsFor(tier: Tier, seats = 1): Limits {
  const limits = TIER_LIMITS[tier];
  if (tier === 'free') return limits;
  const members = seatsFor(seats);
  const pooled: Limits = { ...limits };
  for (const key of PER_MEMBER_LIMITS) pooled[key] = limits[key] * members;
  return pooled;
}

/** Whether `used` has reached a limit. An unlimited limit is never reached. */
export function limitReached(used: number, limit: number | null): boolean {
  return limit !== null && used >= limit;
}

/** The first tier that includes a limit at all: Pro for one that Free leaves out (a 0, or a `false`). */
export function firstTierWith(key: LimitKey): Tier {
  return (
    TIERS.find((tier) => TIER_LIMITS[tier][key] !== 0 && TIER_LIMITS[tier][key] !== false) ?? 'pro'
  );
}
