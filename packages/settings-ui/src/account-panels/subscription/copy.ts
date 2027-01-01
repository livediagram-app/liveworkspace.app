// The Subscription category's sentences (liveworkspace/docs/specs/019-subscription/subscription.md "States",
// "Billing states"). Amounts are the subscription's own, in the currency it was taken in; days are written for the
// reader's locale.
import { MY_WORK_NAME } from '@liveworkspace/ui/own-space';
import {
  formatAmount,
  formatTierLimit,
  limitRow,
  TIER_NAMES,
  type LimitKey,
  type PriceList,
  type SubscriptionSummary,
  type TeamRequests,
} from '@liveworkspace/subscription';
import {
  formatDay,
  formatShortDay,
  membersTotal,
  membersWords,
  monthlyCost,
  seatsCatchingUp,
  standing,
  type Space,
} from '@liveworkspace/subscription-ui';

/** Past due: Pro stays on until the day the service names, which is never before the month paid for ends. */
export function pastDueBody(summary: SubscriptionSummary): string {
  const name = TIER_NAMES[summary.tier];
  const until = summary.graceEnds !== null ? `until ${formatDay(summary.graceEnds)}` : 'for now';
  return `${name} stays on ${until} while you sort it out. Nothing changes before then.`;
}

/** Cancelling: the heading names the day the tier ends. */
export function cancellingTitle(summary: SubscriptionSummary): string {
  const name = TIER_NAMES[summary.tier];
  return summary.periodEnd !== null
    ? `${name} Ends on ${formatDay(summary.periodEnd)}`
    : `${name} Is Ending`;
}

export function cancellingBody(summary: SubscriptionSummary): string {
  return `You keep every ${TIER_NAMES[summary.tier]} limit until then, and you won’t be charged again.`;
}

/** What a space's row says under its name. On Free, its members and what Pro would cost whoever could subscribe it:
 *  "You’re an admin · 6 members · Free · Pro is £36 a month". On Pro, the seats it pays for and, for its admins alone,
 *  what it pays and when that renews; when its members have changed since, that the seats update within the hour. */
export function spaceStanding(space: Space, prices: PriceList): string {
  const { summary, admin } = space;
  // The person's own space needs no word of who runs it while it is a My Work, or nobody else is in it.
  const theirs = space.mine && (space.members <= 1 || space.name === MY_WORK_NAME);
  const role = theirs ? null : admin ? 'You’re an admin' : 'You’re a member';
  const line = (...parts: (string | null)[]) => parts.filter(Boolean).join(' · ');
  if (summary.tier === 'free') {
    const cost = admin ? `Pro is ${membersTotal(prices, space.members)} a month` : null;
    return line(role, membersWords(space), TIER_NAMES.free, cost);
  }
  const seats = `${summary.seats} ${summary.seats === 1 ? 'seat' : 'seats'}`;
  if (space.paidBy) return line(role, seats, TIER_NAMES.pro, 'Paid for by its organisation');
  // What it costs, for its admins and for whoever's card pays.
  const billed = admin || summary.payer?.who === 'you';
  const paid = billed ? [monthlyCost(summary), standing(summary)] : [TIER_NAMES[summary.tier]];
  return line(role, seats, ...paid, seatsCatchingUp(summary));
}

/** A Free space's word to its admins that members asked for Pro: "Bea Lee asked for Pro" or "3 members have asked for
 *  Pro". Null when nobody has, and always for a member. */
export function requestsLine({ admin, summary }: Space): string | null {
  const requests = admin && summary.tier === 'free' ? summary.requests : undefined;
  if (!requests || requests.count === 0) return null;
  const only = requests.count === 1 ? requests.latest[0] : undefined;
  if (only) return `${only.name ?? 'A member'} asked for ${TIER_NAMES.pro}`;
  return `${requests.count} members have asked for ${TIER_NAMES.pro}`;
}

/** One request, as an admin reads it under the team: who, why and when. "Bea Lee · Automation Runs · 21 November". */
export function requestLine(request: TeamRequests['latest'][number]): string {
  return [
    request.name ?? 'A member',
    request.limit ? limitRow(request.limit).label : null,
    formatShortDay(request.at),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** A member's own word that they asked today: "You asked on 21 November". */
export function askedLine({ admin, summary }: Space): string | null {
  return !admin && summary.tier === 'free' && summary.askedAt !== undefined
    ? `You asked on ${formatShortDay(summary.askedAt)}`
    : null;
}

/** One thing that works differently now Pro has ended: its name, what changed, and where it stands. `waiting` marks
 *  what is held until something is done (amber); the rest are only smaller. */
type LapsedChange = {
  key: string;
  name: string;
  what: string;
  state: 'Lower Limit' | 'Waiting' | 'Uploads Paused' | 'Paused';
  waiting: boolean;
};

/**
 * What changed when a space's Pro ended (subscription.md "You're Back on Free"): the limits people meet first, each
 * from the figure the service enforces now and the contract's figure for Pro. Nothing in it is deleted, and the list
 * says so by what it calls each state.
 */
export function lapsedChanges(
  space: Pick<Space, 'summary' | 'members' | 'mine' | 'name'>,
): LapsedChange[] {
  const { summary, members } = space;
  const now = (key: LimitKey): string => {
    const value = summary.limits[key];
    return typeof value === 'number' ? formatAmount(limitRow(key), value) : '';
  };
  // A pooled figure is for one member: the space's seats multiplied it.
  const before = (key: LimitKey): string => formatTierLimit(limitRow(key), 'pro');
  const whose = space.mine ? `${space.name}’s` : 'the space’s';
  const where = space.mine ? space.name : 'the space';
  const back = `${TIER_NAMES.pro} is back`;
  const free = summary.limits.spaceMembers;
  const stored = summary.usage.imageStorageBytes?.used ?? 0;
  const room = summary.limits.imageStorageBytes;
  const over = room !== null && stored >= room && stored > 0;
  return [
    {
      key: 'runs',
      name: 'Automation Runs',
      what: `${now('automationRunsPerMonth')} a month across all ${whose} items again, down from ${before('automationRunsPerMonth')}. Rules that send to Slack, Teams or a webhook stay on.`,
      state: 'Lower Limit',
      waiting: false,
    },
    // Left out when the service sends no members limit (one deployed before it had one).
    ...(typeof free === 'number'
      ? [
          {
            key: 'members',
            name: 'Members in a Space',
            what:
              members > free
                ? `${members} members, and Free holds ${free}. Everyone stays, with all their work; you can’t add anyone until there is room or ${back}.`
                : `Up to ${free} again. Everyone stays, with all their work.`,
            state: 'Lower Limit' as const,
            waiting: members > free,
          },
        ]
      : []),
    over
      ? {
          key: 'images',
          name: 'Image Storage',
          what: `${formatAmount(limitRow('imageStorageBytes'), stored)} of ${now('imageStorageBytes')}. Every image stays; uploads pause until ${where} is under.`,
          state: 'Uploads Paused',
          waiting: true,
        }
      : {
          key: 'images',
          name: 'Image Storage',
          what: `${now('imageStorageBytes')} again, down from ${before('imageStorageBytes')}. Every image stays.`,
          state: 'Lower Limit',
          waiting: false,
        },
    {
      key: 'history',
      name: 'Version History and Snapshots',
      what: `New versions and snapshots are kept for ${now('historyDays')}.`,
      state: 'Lower Limit',
      waiting: false,
    },
    // Work Tracker 1582: what is already in the Trash keeps the date it shows. Left out when the service sends no
    // Trash limit (one deployed before it had one).
    ...(now('trashDays')
      ? [
          {
            key: 'trash',
            name: 'Trash',
            what: `What you delete from now on waits ${now('trashDays')} in the Trash, down from ${before('trashDays')}. Everything already there keeps the date it shows.`,
            state: 'Lower Limit' as const,
            waiting: false,
          },
        ]
      : []),
    // Work Tracker 1666: calendar links answer no cards until Pro is back. Left out where the tier still has them.
    ...(summary.limits.calendarFeeds === false
      ? [
          {
            key: 'calendar',
            name: 'Subscribe to Calendar',
            what: `Calendar links show no cards until ${back}. Every link stays, with its options.`,
            state: 'Paused' as const,
            waiting: false,
          },
        ]
      : []),
    // livesites's custom domains stay live: only adding a new one waits (livesites/docs/specs/040-publishing/
    // custom-domains.md "Pro"). Left out where the tier still has them.
    ...(summary.limits.customDomains === false
      ? [
          {
            key: 'custom-domains',
            name: 'Custom Domains',
            what: `Sites keep the domains they have. Adding a new domain waits until ${back}.`,
            state: 'Paused' as const,
            waiting: false,
          },
        ]
      : []),
    // Reviews already started stay and can be finished; a scale of one's own stays in use (livepeople/docs/specs/).
    ...(summary.limits.personReviews !== null
      ? [
          {
            key: 'person-reviews',
            name: 'Performance Reviews',
            what: `Every review stays, and can be finished. Starting one past ${summary.limits.personReviews} for a person waits until ${back}.`,
            state: 'Paused' as const,
            waiting: false,
          },
        ]
      : []),
    ...(summary.limits.ownRatingScale === false
      ? [
          {
            key: 'rating-scale',
            name: 'Custom Rating Scales',
            what: `Scales in use stay. Changing one to anything but 1 to 5 waits until ${back}.`,
            state: 'Paused' as const,
            waiting: false,
          },
        ]
      : []),
    // Work Tracker 1973, 2069: a space keeps its Drive connection and folder; copying waits.
    ...(summary.limits.driveSync === false
      ? [
          {
            key: 'drive',
            name: 'Google Drive Sync',
            what: `Nothing more is copied to ${whose} Google Drive folder until ${back}. The connection, the folder and every file in it stay.`,
            state: 'Paused' as const,
            waiting: false,
          },
        ]
      : []),
    // livediagram's diagrams kept in GitHub unlock and stay (github-diagrams.md "Pro").
    ...(summary.limits.githubDiagrams === false
      ? [
          {
            key: 'github-diagrams',
            name: 'Diagrams Kept in GitHub',
            what: `Diagrams a repository kept unlock and stay as they are. They lock again when ${back}. Files and pull requests on GitHub stay.`,
            state: 'Paused' as const,
            waiting: false,
          },
        ]
      : []),
    // Work Tracker 1933, 1971: every plan shows the last 7 days; what was recorded on the paid tier keeps to its 180
    // days, hidden past 7 until it is back. Left out where the tier still has the longer history.
    ...(summary.limits.readerInsights === false
      ? [
          {
            key: 'reader-insights',
            name: 'Reader Insights',
            what: `Shared documents show readers from the last 7 days. Readers recorded on ${TIER_NAMES.pro} are kept for 180 days and show again when ${back}.`,
            state: 'Lower Limit' as const,
            waiting: false,
          },
        ]
      : []),
  ];
}
