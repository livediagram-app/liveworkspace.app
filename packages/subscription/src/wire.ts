// How pages and the apps' Workers talk to liveworkspace's subscription service (subscription.md "The subscription
// Worker"): where it lives, the headers it reads, and the shapes it takes and gives.

import type { OrganisationScope, OwnerScope, PayerScope } from './owner';
import type { Currency, PriceList } from './prices';
import { TIER_LIMITS, type LimitKey, type Limits, type Tier } from './tiers';

export const SUBSCRIPTION_API_PATH = '/api/subscription';
export const SUBSCRIPTION_API_URL = `https://www.liveworkspace.app${SUBSCRIPTION_API_PATH}`;

/** An app's Worker names itself here and carries its key as `Authorization: Bearer <key>`. */
export const SUBSCRIPTION_APP_HEADER = 'X-Subscription-App';

export const SUBSCRIPTION_APPS = [
  'livediagram.app',
  'liveplanner.app',
  'livedocuments.app',
  'livedesign.app',
  'livehuddle.app',
  'liveknowledge.app',
  'livesites.app',
  'livemanage.app',
  'liveworkspace.app',
] as const;
export type SubscriptionApp = (typeof SUBSCRIPTION_APPS)[number];

export function isSubscriptionApp(value: unknown): value is SubscriptionApp {
  return SUBSCRIPTION_APPS.some((app) => app === value);
}

// --- States ---

export const SUBSCRIPTION_STATES = ['active', 'cancelling', 'past_due', 'ended'] as const;
export type SubscriptionState = (typeof SUBSCRIPTION_STATES)[number];

/** How long Pro lasts after a renewal fails. */
export const GRACE_DAYS = 7;
export const GRACE_MS = GRACE_DAYS * 24 * 60 * 60 * 1000;

/**
 * How far either side of its period's end a renewal is taken. A provider's word on a renewal (paid, or failed)
 * lands within hours of the period ending, so an `active` subscription stays live this long past its period's end
 * while that word is on its way, and a renewal reported earlier than this before the end is refused: months never
 * stack.
 */
export const RENEWAL_TOLERANCE_DAYS = 3;
export const RENEWAL_TOLERANCE_MS = RENEWAL_TOLERANCE_DAYS * 24 * 60 * 60 * 1000;

// --- Meters ---

/** Counted by the service per owner and month; an app spends before it does the work. */
export const SPEND_METERS = [
  'automationRuns',
  'emailToBoard',
  'formResponses',
  'aiCredits',
  'callMinutes',
] as const;
export type SpendMeter = (typeof SPEND_METERS)[number];

export function isSpendMeter(value: unknown): value is SpendMeter {
  return SPEND_METERS.some((meter) => meter === value);
}

export const SPEND_METER_LIMIT = {
  automationRuns: 'automationRunsPerMonth',
  emailToBoard: 'emailToBoardPerMonth',
  formResponses: 'formResponsesPerMonth',
  aiCredits: 'aiCreditsPerMonth',
  callMinutes: 'callMinutesPerMonth',
} as const satisfies Record<SpendMeter, keyof Limits>;

/** Counts the service holds per owner, one entry per thing held (a published roadmap, a knowledgebase published to
 *  the web). */
export const GAUGES = ['publicRoadmaps', 'publicKnowledgebases'] as const;
export type Gauge = (typeof GAUGES)[number];

export function isGauge(value: unknown): value is Gauge {
  return GAUGES.some((gauge) => gauge === value);
}

export const GAUGE_LIMIT = {
  publicRoadmaps: 'publicRoadmaps',
  publicKnowledgebases: 'publicKnowledgebases',
} as const satisfies Record<Gauge, keyof Limits>;

/**
 * What media holds for an owner (a person's or a team's gallery, a person's walkthroughs). Media counts them live,
 * where it enforces them; the service keeps no copy, and asks media when it shows an owner their usage, so the
 * figure shown can never drift from the one enforced.
 */
export const MEDIA_COUNTS = ['imageStorageBytes', 'walkthroughsStored'] as const;
export type MediaCount = (typeof MEDIA_COUNTS)[number];

/** What the subscription service names itself to media, in media's own caller header, with the key the two share. */
export const MEDIA_USAGE_CALLER = 'subscription';
export const MEDIA_USAGE_CALLER_HEADER = 'X-Media-App';
/** `POST <media>/app/usage/owners`: several owners' counts in one call. */
export const MEDIA_USAGE_OWNERS_MAX = 60;
/** An owner media holds nothing for is absent. */
export type MediaUsageResponse = { usage: Partial<Record<OwnerScope, Record<MediaCount, number>>> };

export type UsageKey = SpendMeter | Gauge | MediaCount;

/** What an owner has used of one limit. */
export type UsageEntry = { used: number };
export type Usage = Partial<Record<UsageKey, UsageEntry>>;

// --- The apps' Workers ---

/** What an app's Worker enforces for an owner: the tier and its limits, the pooled ones already multiplied by its seats. */
export type Entitlement = {
  owner: OwnerScope;
  tier: Tier;
  seats: number;
  limits: Limits;
};

export type SpendRequest = { owner: OwnerScope; meter: SpendMeter; amount: number };
/**
 * Why an answer is the client's own and not the service's: the service could not be reached (the spend is allowed
 * and nothing was counted), it answered but refused the request (a wrong key, a body it will not take: nothing is
 * allowed), or this Worker holds no key (allowed against Free's numbers, uncounted; refused where Free has none).
 */
export type UnmeteredReason = 'unreachable' | 'refused' | 'no_key';

/** `ok` false means nothing was spent: the limit was reached, or (`unmetered`) the service refused the request.
 *  `limit` null is unlimited. `unmetered` is absent on the service's own answer. */
export type SpendResult = {
  ok: boolean;
  used: number;
  limit: number | null;
  tier: Tier;
  unmetered?: UnmeteredReason;
};

export type GaugeRequest = { owner: OwnerScope; gauge: Gauge; op: 'add' | 'remove'; key: string };
/** `ok` false means an `add` would pass the limit and was not recorded, or (`unmetered`) the service refused the
 *  request. `unmetered` is absent on the service's own answer. */
export type GaugeResult = {
  ok: boolean;
  used: number;
  limit: number | null;
  tier: Tier;
  unmetered?: UnmeteredReason;
};

export const GAUGE_KEY_MAX = 200;
/** No single spend is larger than this: a call's minutes are spent as they pass, never in one lump. */
export const SPEND_AMOUNT_MAX = 1000;

// --- A person's browser ---

/**
 * Whose card pays for a subscription, as its admins and the payer themself see it (subscription.md "Whose card pays").
 * A name and nothing more: never the card, its digits or an address.
 */
export type SpacePayer = {
  /** `you`: the reader, even once they have left and come back (`left`). `unknown`: from before it was kept, and not
   *  worked out. Any admin manages the billing of such a one, as before. */
  who: 'you' | 'other' | 'unknown';
  /** The other person's name, or null when accounts has none (a closed account). Always null for `you` and `unknown`. */
  name: string | null;
  /** They left, or closed their account: their card is not charged again, and Pro ends with the paid period. */
  left: boolean;
  /** Whether the reader may open the billing page. */
  manage: boolean;
  /** Whether the reader may add a card of their own. */
  addCard: boolean;
  /** Whether the reader, another admin, may cancel it. A service from before that says nothing. */
  cancel?: boolean;
  /** When a card added now is first charged, in ms: the day the paid period ends. Null for at once, when no paid period
   *  is left, and where none may be added. */
  chargedFrom: number | null;
  /** An organisation takes the space on when this ends, so nobody needs to add one. */
  takenOn: boolean;
};

/** One owner's subscription as its owner, or a member of its team, sees it. */
export type SubscriptionSummary = {
  owner: OwnerScope;
  tier: Tier;
  /** Null on Free. */
  state: SubscriptionState | null;
  seats: number;
  /** The currency the subscription was taken in, and what it costs a month in all. Null on Free, and for a team's
   *  member who is not one of its admins: a team's billing is its admins' to see. */
  currency: Currency | null;
  amount: number | null;
  /** When the paid period renews, or while `cancelling` the day Pro ends, in ms. Null on Free, and for a team's
   *  member who is not one of its admins. */
  periodEnd: number | null;
  /** While `past_due`: the day Pro ends unless the payment is recovered (the later of the paid period's end and
   *  grace's). Null otherwise, and for a team's member who is not one of its admins. */
  graceEnds: number | null;
  limits: Limits;
  usage: Usage;
  /** Only on Free, for an owner whose Pro ended within `ENDED_SHOWN_MS` and who has not dismissed the word
   *  of it: when it ended, in ms. Never for a team's member who is not one of its admins. */
  endedAt?: number;
  /** Whose card pays. Absent on Free, for a space its organisation pays for, and for a member who neither pays nor is
   *  an admin. */
  payer?: SpacePayer;
};

/** How long after a paid tier ended its owner is still told so ("You're Back on Free"). */
export const ENDED_SHOWN_DAYS = 30;
export const ENDED_SHOWN_MS = ENDED_SHOWN_DAYS * 24 * 60 * 60 * 1000;

/** One member's request for Pro, as the team's admins see it: who, the limit that prompted it, their note
 *  (at most `TEAM_REQUEST_NOTE_MAX` characters), when. */
export type TeamRequest = {
  name: string | null;
  limit: LimitKey | null;
  note: string | null;
  at: number;
};
/** The longest note a member may send with a request for Pro. */
export const TEAM_REQUEST_NOTE_MAX = 500;
/** How many members have asked lately, and the newest few of them. */
export type TeamRequests = { count: number; latest: TeamRequest[] };
/** A request is shown to the team's admins for this long, and then dropped. */
export const TEAM_REQUESTS_KEPT_DAYS = 30;
export const TEAM_REQUESTS_KEPT_MS = TEAM_REQUESTS_KEPT_DAYS * 24 * 60 * 60 * 1000;
/** No more requests than this are named to an admin; `count` covers the rest. */
export const TEAM_REQUESTS_SHOWN = 5;

/** A space the person is in, other than their own. Someone else's (`my_<accountId>`) is one like any other once that
 *  account is converted; until then they are always a `member` of it, as only its owner pays for it. */
export type TeamSubscription = SubscriptionSummary & {
  teamId: string;
  name: string;
  role: 'admin' | 'member';
  members: number;
  /** A Free team's members who asked for Pro lately. Only for its admins, and absent when nobody has. */
  requests?: TeamRequests;
  /** When the caller themself last asked this team's admins, in ms. Absent when they have not lately. */
  askedAt?: number;
  /** The organisation that pays for its Pro (subscription.md "Organisations"), its id. Absent when the
   *  team pays itself or is Free. */
  paidBy?: string;
};

/** One team of an organisation as its Billing tab shows it (subscription.md "Organisations"). */
export type OrganisationTeamBilling = {
  teamId: string;
  name: string;
  members: number;
  /** The seats it adds (or would, before the organisation subscribes): its people not already counted under a chosen
   *  team before it by name. 0 when not chosen. */
  seats: number;
  /** Whether the organisation's choice (All teams, or its switch under Chosen teams) includes it, subscribed or not. */
  chosen: boolean;
  /** Whether the organisation pays for its Pro now: chosen, while the organisation's own subscription is live. Never
   *  true before it subscribes or after its subscription ended, so nothing reads as Pro that the limits don't give. */
  covered: boolean;
  /** Whether it pays for Pro itself (its own subscription, live), "Pays itself". While covered too, the
   *  organisation takes it on when what it paid for ends. */
  paysItself: boolean;
};

/** An organisation's billing, for its admins: `GET /organisation?id=`. */
export type OrganisationBilling = {
  owner: OrganisationScope;
  organisationId: string;
  name: string;
  /** All teams (new ones included), or the teams chosen one by one. */
  allTeams: boolean;
  /** The organisation's own subscription; Free when it has none. */
  tier: Tier;
  state: SubscriptionState | null;
  currency: Currency;
  /** One seat's monthly price. */
  unitAmount: number;
  /** People counted once across the covered teams, and what they cost a
   *  month. */
  seats: number;
  amount: number;
  periodEnd: number | null;
  /** Whose card pays. Absent while it is not subscribed. */
  payer?: SpacePayer;
  teams: OrganisationTeamBilling[];
};

/** The person's own space as `/me` tells it, converted or not: its joined members (1 until they share it), and for
 *  whoever runs it, who among them asked for Pro lately. `owner` names it as an item in it does, `t:my_<accountId>` or the
 *  space that is theirs now. */
export type PersonalSubscription = SubscriptionSummary & {
  members: number;
  requests?: TeamRequests;
  /** What everyone in it calls it. Absent, with the two below, while it is still a My Work: its owner's alone to run. */
  name?: string;
  /** Another admin can have made them a member of it, as of any space. */
  role?: 'admin' | 'member';
  /** When they last asked its admins for Pro themself, as a member. */
  askedAt?: number;
};

export type MeResponse = {
  personal: PersonalSubscription;
  teams: TeamSubscription[];
  prices: PriceList;
  /** `stripe`, `mock` (never in production), or `none` when no provider is set up. */
  provider: string;
};

/** What a page may know of the owner of the item it has open: enough to word a limit and offer the right action. */
export type OwnerView = {
  owner: OwnerScope;
  /** Null, with `limits`, for someone who is neither the owner nor on the owning team: whether another person or
   *  team subscribes is not theirs to learn. The item's own app tells them the limits they meet. */
  tier: Tier | null;
  limits: Limits | null;
  /** `upgrade` for the owner or a team admin, `ask_admin` for a team's other members, `none` for anyone else. */
  action: 'upgrade' | 'manage' | 'ask_admin' | 'none';
  /** It is the reader's own space. Absent for any other. */
  own?: true;
};

/** Whether `value` names one of the contract's limits. */
export function isLimitKey(value: unknown): value is LimitKey {
  return typeof value === 'string' && Object.hasOwn(TIER_LIMITS.free, value);
}

/** `POST /team-request`: a team's member asks its admins for Pro, naming the limit that prompted it.
 *  `sent` false means this member already asked this team today: nothing new was recorded, and `askedAt` is when
 *  they did. */
export type TeamRequestResponse = { sent: boolean; askedAt: number };

/** Where to send the person: the checkout, or the billing portal. */
export type RedirectResponse = { url: string };

export type PricesResponse = { prices: PriceList };

/** The refusals the service answers with, as `{ error }`. */
export const SUBSCRIPTION_ERRORS = [
  'unauthorised',
  'bad_request',
  'not_found',
  'not_team_admin',
  /** A request for Pro from someone who is not a joined member of that team now. */
  'not_team_member',
  'already_subscribed',
  'not_subscribed',
  /** A billing change the subscription's state does not allow: resuming one that was never cancelled, say. */
  'invalid_state',
  'rate_limited',
  /** No billing provider is set up, so nothing can be bought or managed. */
  'billing_unavailable',
  /** A team's billing needs accounts to say the caller is one of its admins now, and accounts could not. Try again. */
  'accounts_unavailable',
  /** A team its organisation pays for: its billing is the organisation's (subscription.md "Organisations"). */
  'paid_by_organisation',
  /** An organisation's billing is its admins'. */
  'not_organisation_admin',
  /** Two organisations that both pay can't be merged: one would pay twice. */
  'both_subscribed',
  /** The billing page is only for whoever's card pays (subscription.md "Whose card pays"). */
  'not_payer',
] as const;
export type SubscriptionError = (typeof SUBSCRIPTION_ERRORS)[number];

// --- The mock billing provider's pages (subscription.md "Billing") ---

/** What the mock checkout page shows. Its id is an unguessable token, as a hosted checkout's link is. */
export type MockCheckout = {
  id: string;
  /** A person, a team, or an organisation paying for its teams. */
  owner: PayerScope;
  /** The person's or the team's name. */
  ownerName: string;
  tier: Exclude<Tier, 'free'>;
  seats: number;
  currency: Currency;
  /** One seat, and the whole month. */
  unitAmount: number;
  amount: number;
  /** When the first payment is taken: the end of a month someone else already paid for. Null when it is now. */
  startsAt: number | null;
  returnTo: string;
};

export const MOCK_CHECKOUT_ACTIONS = ['pay', 'cancel'] as const;
export type MockCheckoutAction = (typeof MOCK_CHECKOUT_ACTIONS)[number];

/** What the mock billing portal shows. */
export type MockPortal = {
  id: string;
  ownerName: string;
  subscription: SubscriptionSummary;
  /** The space's joined members, which its seats follow. Null when accounts could not say, or for an organisation. */
  members: number | null;
  returnTo: string;
};

/** Cancel and Resume are a subscriber's own. The rest stand in for what Stripe's webhooks will report. */
export const MOCK_PORTAL_ACTIONS = [
  'cancel',
  'resume',
  'fail_payment',
  'recover_payment',
  'end_grace',
  'end_period',
  'renew',
  'set_seats',
] as const;
export type MockPortalAction = (typeof MOCK_PORTAL_ACTIONS)[number];

export type MockPortalRequest = { action: MockPortalAction; seats?: number };
