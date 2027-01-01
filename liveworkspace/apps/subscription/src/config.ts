// The subscription service's own numbers (liveworkspace/docs/specs/019-subscription/blueprints/README.md
// "Constants"). The tiers, limits and prices are the contract's (@liveworkspace/subscription), never restated here.

import { SUBSCRIPTION_API_PATH } from '@liveworkspace/subscription';

export const API_PATH = SUBSCRIPTION_API_PATH;

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** No request body is larger than this: every one is a few short fields. */
export const MAX_BODY_BYTES = 4096;

/** A `returnTo` longer than this is refused. */
export const RETURN_TO_MAX = 2000;

/** How long a mock checkout's link works. */
export const MOCK_CHECKOUT_TTL_MS = 30 * MINUTE_MS;
/** How long a mock billing portal's link works. */
export const MOCK_PORTAL_TTL_MS = 60 * MINUTE_MS;

/** The sweep renews no more mock subscriptions than this in one run: the rest wait an hour, live meanwhile. */
export const MOCK_RENEWALS_PER_SWEEP = 200;

/** A call to accounts or to media is given up on after this long. */
export const SERVICE_CALL_TIMEOUT_MS = 3000;

/** `/me` answers for no more teams than this: the ones the token lists first. */
export const ME_TEAMS_MAX = 50;
/** A team's joined member count is asked of accounts again after this long: brief, so someone who joined a moment
 *  ago is counted on the next read, and long enough that a page's burst of reads asks once. */
export const MEMBERS_FRESH_MS = 30 * 1000;
/** One isolate remembers no more teams' member counts than this: the oldest goes first. */
export const MEMBERS_CACHE_MAX = 500;

/** The sweep keeps this many months of spend counters, the current one included. */
export const SPEND_MONTHS_KEPT = 13;
/** A subscribed space's seats are set from its joined members again after this long: under the hourly cron's own hour,
 *  so a run a moment early never waits for the next one, and seats follow members within the hour. */
export const SEATS_CHECK_EVERY_MS = 30 * MINUTE_MS;
/** The sweep checks no more spaces' seats than this in one run: asked of accounts 50 a call. */
export const SEATS_CHECKS_PER_SWEEP = 200;

/** How often the sweep asks accounts which owners are gone (its own cron's hour): what turns its pages. */
export const GONE_CHECK_EVERY_MS = 60 * MINUTE_MS;
/** The sweep asks about no more owners than this in one run; past it, the next run takes the next page. */
export const GONE_CHECKS_PER_SWEEP = 500;
/** One run cancels no more gone owners' subscriptions than this: the rest are the next run's. */
export const GONE_CANCELS_PER_RUN = 20;
/** Up to this many closed accounts (or people whose card pays, src/payers/leaving.ts) at once are taken at accounts' word; past it, not when they are half or more of the
 *  accounts asked about (src/gone-owners.ts). */
export const GONE_ACCOUNTS_TRUSTED = 5;

/** The sweep asks accounts about no more payers than this in one run, the ones asked about longest ago first. */
export const PAYER_CHECKS_PER_SWEEP = 500;
/** While more payers read as gone at once than is believable, one run lets through this many of those accounts holds a
 *  record of leaving for (src/payers/leaving.ts). */
export const PAYERS_LET_THROUGH = 5;
/** How long before it renews another admin's card may still take over from one that is renewing: a checkout stays open for
 *  an hour, and the sweep that makes sure of the old one comes within another. */
export const TAKE_OVER_MARGIN_MS = 3 * 60 * 60 * 1000;
/** From the email to a payer that their space's other admins may cancel or pay instead, until they may. */
export const ADMINS_NOTICE_MS = 7 * DAY_MS;
/** How long a cancel asked for by another admin may take to show before its email is dropped. */
export const CANCEL_SHOWS_WITHIN_MS = 60 * 60 * 1000;
/** One run stops, or checks again, no more payers' subscriptions than this. */
export const PAYER_STOPS_PER_RUN = 20;
/** One stopped for someone who left is looked at again this often until its provider says it is over, and one whose payer
 *  is unknown is tried again. */
export const PAYER_RECHECK_EVERY_MS = DAY_MS;
/** One sweep works out no more payers from before they were kept than this. */
export const PAYERS_WORKED_OUT_PER_SWEEP = 20;
/** How long before Pro ends its admins are reminded that nobody's card is on it. */
export const REMIND_BEFORE_MS = 7 * DAY_MS;
/** One run sends the emails of no more payers who left than this. */
export const NOTICES_PER_RUN = 50;
/** Accounts sends the emails before it answers, so it is given longer than a read. */
export const NOTICE_TIMEOUT_MS = 20 * 1000;
/** One nudge names no more people than this. */
export const PEOPLE_PER_POKE = 20;

/** One sweep tells Stripe the new name of no more spaces than this (src/own-spaces/stripe-name.ts). */
export const OWN_SPACES_TOLD_PER_SWEEP = 20;

/** How long a browser may keep the prices it was shown. Never a shared cache: the answer follows the visitor's country. */
export const PRICES_MAX_AGE_SECONDS = 300;

/** The Stripe API version every call is pinned to: the first with Managed Payments on a Checkout Session. */
export const STRIPE_API_VERSION = '2026-04-22.dahlia';
/** A call to Stripe is given up on after this long. */
export const STRIPE_CALL_TIMEOUT_MS = 8000;
/** A webhook whose signed time is further than this from now is refused, so an old one can't be sent again. */
export const STRIPE_SIGNATURE_TOLERANCE_S = 300;
/** No webhook body is larger than this. Stripe's events for a subscription are a few kilobytes. */
export const STRIPE_WEBHOOK_MAX_BYTES = 512 * 1024;
/** How long a Stripe Checkout's link works. Stripe takes 30 minutes to a day. */
export const STRIPE_CHECKOUT_TTL_MS = 60 * MINUTE_MS;
/** A live Stripe subscription not heard of for this long is read from Stripe by the sweep. */
export const STRIPE_SYNC_EVERY_MS = DAY_MS;
/** The sweep reads no more Stripe subscriptions than this in one run. */
export const STRIPE_SYNCS_PER_SWEEP = 20;
