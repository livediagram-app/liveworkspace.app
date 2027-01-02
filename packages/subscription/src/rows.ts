// The comparison every page shows (subscription.md "What people see"): one row per limit, grouped, with the app it
// belongs to, a sentence that explains it, and how its number reads. The upgrade dialog, the pricing page and
// Settings all draw these rows, so a limit is described once.

import { isPerMemberLimit, TIER_LIMITS, type LimitKey, type Tier } from './tiers';
import { formatBinaryBytes, formatBytes, formatDays, NUMBER } from './format';

// Kept here too: the comparison's callers read every formatter from the rows.
export { formatBinaryBytes, formatBytes, formatDays } from './format';
import type { UsageKey } from './wire';

export const LIMIT_GROUPS = [
  'People',
  'Automation',
  'Publishing',
  'AI',
  'Storage and History',
  'Recording and Calls',
] as const;
export type LimitGroup = (typeof LIMIT_GROUPS)[number];

/** Every app, in the order their logos are drawn. */
export const ROW_APPS = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
  'livesites',
  'livemanage',
] as const;
/** An app a row applies to: each one's logo is drawn beside the row (owner, 2026-11-22: never liveworkspace's). */
export type RowApp = (typeof ROW_APPS)[number];

// Which apps a shared limit applies to, as each app uses it (verified in each app's code, 2026-11-22).
const EVERY_APP: readonly RowApp[] = ROW_APPS;
// Walkthroughs: every app but livehuddle, which records none.
const WALKTHROUGH_APPS: readonly RowApp[] = ROW_APPS.filter((app) => app !== 'livehuddle');

// `free`: a yes on every tier (Bring Your Own AI). `included`: a yes or no a tier has (Subscribe to Calendar).
// `binaryBytes`: a size set in units of 1,024 (Largest File).
type RowUnit = 'count' | 'bytes' | 'binaryBytes' | 'days' | 'duration' | 'free' | 'included';

export type LimitRow = {
  key: LimitKey;
  label: string;
  group: LimitGroup;
  /** The apps it applies to, in ROW_APPS order. */
  apps: readonly RowApp[];
  /** What it counts, for someone who does not know the feature: a few short points, one line each. */
  info: readonly string[];
  unit: RowUnit;
  /** "a day" or "a month", after the number. */
  per?: 'a day' | 'a month';
  /** A yes or no that Free has part of: how a tier without it and a tier with it read (Reader Insights: "Last 7 days",
   *  "180 days"). Such a row is never "Not included", so no screen locks it behind Pro. */
  tierWords?: { readonly without: string; readonly with: string };
  /** A count Free caps rather than spends: "Up to 5". */
  atMost?: true;
  /** The usage shown beside it, when there is any to show. */
  usage?: UsageKey;
  /** Left out of the tier comparison: the same on every tier, so nothing to compare (Largest File).
   *  Settings and a space's Usage tab still list it. */
  compared?: false;
};

/** Every limit people are shown, in the order every list draws them. */
export const LIMIT_ROWS: readonly LimitRow[] = [
  {
    key: 'spaceMembers',
    label: 'Members in a Space',
    group: 'People',
    apps: EVERY_APP,
    info: [
      'Everyone who can open and edit the space’s work.',
      'An invitation waiting for an answer keeps a place.',
      'People you share one item with don’t count.',
    ],
    unit: 'count',
    atMost: true,
  },
  {
    key: 'automationRunsPerMonth',
    label: 'Automation Runs',
    group: 'Automation',
    apps: EVERY_APP,
    info: [
      'Each run that does something counts as one.',
      'So does each message a run sends to Slack, Teams or a webhook.',
      'A rule whose conditions don’t match costs nothing.',
      'Counted across all your items, in every app.',
    ],
    unit: 'count',
    per: 'a month',
    usage: 'automationRuns',
  },
  {
    key: 'emailToBoardPerMonth',
    label: 'Email to Board',
    group: 'Automation',
    apps: ['liveplanner'],
    info: ['Emails sent to a board’s address that become cards.', 'Counted across all your plans.'],
    unit: 'count',
    per: 'a month',
    usage: 'emailToBoard',
  },
  {
    key: 'formResponsesPerMonth',
    label: 'Form Responses',
    group: 'Publishing',
    apps: ['liveplanner'],
    info: [
      'Each answer to one of your forms counts as one response.',
      'Counted across all your plans, each month.',
    ],
    unit: 'count',
    per: 'a month',
    usage: 'formResponses',
  },
  {
    key: 'publicRoadmaps',
    label: 'Public Roadmaps',
    group: 'Publishing',
    apps: ['liveplanner'],
    info: [
      'Publish a board as a public page.',
      'Anyone can view it and vote, without an account.',
      'Visitors and votes are never limited.',
    ],
    unit: 'count',
    usage: 'publicRoadmaps',
  },
  {
    key: 'publicKnowledgebases',
    label: 'Public Knowledgebases',
    group: 'Publishing',
    apps: ['liveknowledge'],
    info: [
      'Publish a knowledgebase as a public site.',
      'Anyone can read and search it, without an account.',
      'Readers and searches are never limited.',
    ],
    unit: 'count',
    usage: 'publicKnowledgebases',
  },
  {
    key: 'calendarFeeds',
    label: 'Subscribe to Calendar',
    group: 'Publishing',
    apps: ['liveplanner'],
    info: [
      'A private link that puts a plan’s card dates in your own calendar.',
      'Google Calendar, Outlook and Apple Calendar keep them up to date.',
      'One for each plan, and one for your own cards across plans.',
    ],
    unit: 'included',
  },
  {
    key: 'customDomains',
    label: 'Custom Domains',
    group: 'Publishing',
    apps: ['livesites'],
    info: [
      'Publish a site at your own domain, such as www.example.com.',
      'HTTPS turns on by itself once the DNS record is found.',
      'Your free livesites address keeps working and sends visitors to it.',
    ],
    unit: 'included',
  },
  {
    key: 'readerInsights',
    label: 'Reader Insights',
    group: 'Publishing',
    apps: ['livedocuments'],
    info: [
      'Who opened a document you shared, and how far they read.',
      'How many reached each slide or page, and the time spent on it.',
      'Every plan shows the last 7 days. Pro adds 30 days and all time.',
    ],
    unit: 'included',
    // Every tier has the last 7 days; Pro's is the longer history (Work Tracker 1971).
    tierWords: { without: 'Last 7 days', with: '180 days' },
  },
  {
    key: 'personReviews',
    label: 'Reviews for a Person',
    group: 'People',
    apps: ['livemanage'],
    info: [
      'Performance reviews in one person’s file.',
      'Everything else in the file is on every plan.',
      'On Free, reviews past the limit stay. Nothing is deleted.',
    ],
    unit: 'count',
    atMost: true,
  },
  {
    key: 'ownRatingScale',
    label: 'Your Own Rating Scale',
    group: 'People',
    apps: ['livemanage'],
    info: [
      'Rename, add or remove the ratings a review uses.',
      'Every plan has the 1 to 5 scale.',
      'On Free, a scale you already use stays.',
    ],
    unit: 'included',
  },
  {
    key: 'aiCreditsPerMonth',
    label: 'AI Credits',
    group: 'AI',
    // Built-in AI in every app spends them: Ask AI everywhere, and each app's own drafts, steps and reads (Work Tracker
    // 1588: they are the limit people meet, the daily caps only abuse ceilings).
    apps: EVERY_APP,
    info: [
      'Built-in AI spends them, in every app.',
      'Most requests cost one credit, such as an Ask question or a drafted rule.',
      'No daily cap stops you before your credits run out.',
      'A space’s own AI key spends none.',
    ],
    unit: 'count',
    per: 'a month',
    usage: 'aiCredits',
  },
  {
    key: 'ownAiKey',
    label: 'Bring Your Own AI',
    group: 'AI',
    apps: EVERY_APP,
    info: [
      'Add your own Claude or OpenAI key to a space.',
      'Set it for your own space or any other you run.',
      'Free on every plan. Only a rule’s AI steps still spend AI credits.',
    ],
    unit: 'free',
  },
  {
    key: 'aiKnowledgeHistoryDays',
    label: 'AI Knowledge History',
    group: 'AI',
    apps: ['liveknowledge'],
    info: ['What AI agents read and asked in your knowledgebases.', 'How far back you can look.'],
    unit: 'days',
  },
  {
    key: 'imageStorageBytes',
    label: 'File Storage',
    group: 'Storage and History',
    apps: EVERY_APP,
    info: [
      'The total size of the files you upload to the Explorer.',
      'The pictures you add in every app count too.',
    ],
    unit: 'bytes',
    usage: 'imageStorageBytes',
  },
  {
    key: 'fileMaxBytes',
    label: 'Largest File',
    group: 'Storage and History',
    apps: EVERY_APP,
    info: ['The largest single file you can upload.'],
    unit: 'binaryBytes',
    compared: false,
  },
  {
    key: 'historyDays',
    label: 'Version History and Snapshots',
    group: 'Storage and History',
    apps: EVERY_APP,
    info: [
      'Earlier versions and snapshots of your work.',
      'How long they’re kept, so you can go back to them.',
    ],
    unit: 'days',
  },
  {
    key: 'trashDays',
    label: 'Trash',
    group: 'Storage and History',
    apps: EVERY_APP,
    info: [
      'What you delete waits in the Trash.',
      'Restore it any time before then.',
      'After that, it’s removed for good.',
    ],
    unit: 'days',
  },
  {
    key: 'driveSync',
    label: 'Google Drive Sync',
    group: 'Storage and History',
    apps: EVERY_APP,
    info: [
      'The space’s files and folders, kept in one Google Drive folder.',
      'One admin connects it for everyone in the space.',
      'On Free it pauses. Nothing already in Drive is deleted.',
    ],
    unit: 'included',
  },
  {
    key: 'githubDiagrams',
    label: 'Diagrams Kept in GitHub',
    group: 'Storage and History',
    apps: ['livediagram'],
    info: [
      'A repository keeps a diagram, which locks here.',
      'Every change goes in as a pull request.',
      'On Free they unlock and stay. Nothing is deleted.',
    ],
    unit: 'included',
  },
  {
    key: 'walkthroughMaxMs',
    label: 'Walkthrough Length',
    group: 'Recording and Calls',
    apps: WALKTHROUGH_APPS,
    info: ['The longest one recorded walkthrough can run.'],
    unit: 'duration',
  },
  {
    key: 'walkthroughsStored',
    label: 'Walkthroughs Stored',
    group: 'Recording and Calls',
    apps: WALKTHROUGH_APPS,
    info: ['How many recorded walkthroughs you can keep at once.'],
    unit: 'count',
    usage: 'walkthroughsStored',
  },
  {
    key: 'callMinutesPerMonth',
    label: 'Call Minutes',
    group: 'Recording and Calls',
    apps: ['livehuddle'],
    info: [
      'Counted while two or more people are in a livehuddle call.',
      'Each person counts for each minute.',
      'Being in a Space alone counts nothing.',
    ],
    unit: 'count',
    per: 'a month',
    usage: 'callMinutes',
  },
];

/** Limits no list shows: technical ceilings, whose rows only word a refusal at them. */
export const UNSHOWN_LIMIT_ROWS: readonly LimitRow[] = [
  {
    key: 'imageMaxBytes',
    label: 'Largest Picture',
    group: 'Storage and History',
    apps: EVERY_APP,
    info: ['The largest single picture you can upload.'],
    unit: 'bytes',
    compared: false,
  },
];

export function limitRow(key: LimitKey): LimitRow {
  const named = (candidate: LimitRow) => candidate.key === key;
  const row = LIMIT_ROWS.find(named) ?? UNSHOWN_LIMIT_ROWS.find(named);
  if (!row) throw new Error(`No comparison row for ${key}`);
  return row;
}

/** A plain number of a row's unit, without its period: 1,500, 500 MB, 30 minutes. */
export function formatAmount(row: LimitRow, value: number): string {
  if (row.unit === 'bytes') return formatBytes(value);
  if (row.unit === 'binaryBytes') return formatBinaryBytes(value);
  if (row.unit === 'days') return formatDays(value);
  if (row.unit === 'duration') return `${NUMBER.format(Math.round(value / 60_000))} minutes`;
  return NUMBER.format(value);
}

/** One cell of the comparison: what a tier allows for a row, as words. */
export function formatTierLimit(row: LimitRow, tier: Tier): string {
  const value = TIER_LIMITS[tier][row.key];
  // A yes-or-no limit: Bring Your Own AI is free on every tier, Subscribe to Calendar included on some.
  if (row.unit === 'free' || row.unit === 'included' || typeof value === 'boolean') {
    if (row.tierWords) return value ? row.tierWords.with : row.tierWords.without;
    if (!value) return 'Not included';
    return row.unit === 'included' ? 'Included' : 'Free';
  }
  if (value === null) return 'Unlimited';
  if (value === 0) return 'Not included';
  const amount = formatAmount(row, value);
  if (tier === 'pro' && isPerMemberLimit(row.key)) return `${amount} a member`;
  if (row.atMost) return `Up to ${amount}`;
  return row.per ? `${amount} ${row.per}` : amount;
}

/** "42 of 100", or just the count against an unlimited limit. */
export function formatUsage(row: LimitRow, used: number, limit: number | null): string {
  const amount = formatAmount(row, used);
  return limit === null ? amount : `${amount} of ${formatAmount(row, limit)}`;
}

/** The apps under a row's name: "Every app", "Every app but livehuddle", "liveknowledge", "livediagram,
 *  liveplanner and liveknowledge". */
export function rowAppsName(apps: readonly RowApp[]): string {
  if (apps.length === ROW_APPS.length) return 'Every app';
  if (apps.length === ROW_APPS.length - 1) {
    return `Every app but ${ROW_APPS.find((app) => !apps.includes(app))}`;
  }
  if (apps.length === 1) return apps[0]!;
  return `${apps.slice(0, -1).join(', ')} and ${apps.at(-1)}`;
}
