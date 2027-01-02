// Stripe's word is the truth (subscription.md "Stripe"): a webhook only says that something changed, so the Worker
// reads the subscription fresh from Stripe and writes the owner's row from it. The same subscription read twice
// writes the same row, so an event that comes twice, late or out of order can't leave a wrong state behind. Nor can
// two handled at once: Stripe is read after the owner's row, and the write lands only on the row that was read.

import {
  anchorDayOf,
  GRACE_MS,
  isCurrency,
  PRICES,
  seatsFor,
  type PayerScope,
  type SubscriptionState,
} from '@liveworkspace/subscription';
import { stripeNameDue } from '../../own-spaces/due';
import { payerNamed } from '../../spaces';
import { clearTeamRequests } from '../../team-requests';
import {
  keepProUntil,
  notePayerStatement,
  readPayer,
  replacedStatement,
  type PayerRow,
} from '../../payers/store';
import { isLive, liveUntil, type SubscriptionRow } from '../../subscriptions/state';
import { readSubscription, writeSubscriptionStatement } from '../../subscriptions/store';
import {
  StripeError,
  type StripeCall,
  type StripeSubscription,
  type StripeSubscriptionStatus,
} from './api';
import { STRIPE, isOurPrice, type StripeConfig } from './config';
import { clearOpenCheckout, rememberCustomer } from './customers';
import { payingSince } from './paying-since';
import { dropWaitingItems, endsByItself, holdRetries, stopCharging } from './stop';

const STATES: Record<StripeSubscriptionStatus, Exclude<SubscriptionState, 'cancelling'> | null> = {
  active: 'active',
  trialing: 'active',
  past_due: 'past_due',
  canceled: 'ended',
  unpaid: 'ended',
  // Never paid (a checkout not finished), or a state this service never puts one in.
  incomplete: null,
  incomplete_expired: null,
  paused: null,
};

/** Why a subscription read from Stripe wrote nothing. */
type Unsynced = 'not_ours' | 'not_used' | 'another_is_live' | 'duplicate' | 'replaced';

/**
 * The row Stripe's subscription makes for its owner, given what the owner's row holds now, or why it makes none.
 * Pure.
 *
 * - `not_ours`: no owner in its metadata, a guest's, or a Price that is not Pro's nor one it was sold at before.
 * - `not_used`: a state this service has no use for (never paid, paused).
 * - `another_is_live`: the owner's live row is another subscription's, and this one has ended: an old one's late word.
 * - `duplicate`: the owner's live row is another Stripe subscription's, and this one is live too. The caller cancels it.
 *   Not one that takes over from the row's: the row is this one's from now on.
 *
 * `proUntil`: how long Pro lasts for one cancelled at once because its payer left with the last month unpaid.
 */
export function rowFromStripe(
  config: StripeConfig,
  sub: StripeSubscription,
  held: SubscriptionRow | null,
  now: number,
  proUntil: number | null = null,
): { row: SubscriptionRow; owner: PayerScope } | Unsynced {
  const owner = payerNamed(sub.metadata?.owner);
  const item = sub.items?.data?.[0];
  if (!owner || !item || !isOurPrice(config, item.price.id)) return 'not_ours';
  const atStripe = STATES[sub.status];
  if (atStripe === null) return 'not_used';
  const same = held?.provider === STRIPE && held.provider_ref === sub.id;
  if (held && !same && isLive(held, now)) {
    if (atStripe === 'ended') return 'another_is_live';
    if (!takesOver(sub, held)) return 'duplicate';
  }
  const mine = same ? held : null;
  // Stopped for someone who left while a renewal was unpaid: over at Stripe, and Pro until the day it was promised.
  const kept = atStripe === 'ended' && mine !== null && proUntil !== null && proUntil > now;
  const stored = kept ? 'active' : atStripe;

  const cancelling = kept || sub.cancel_at_period_end || sub.cancel_at !== null;
  const state: SubscriptionState = stored !== 'ended' && cancelling ? 'cancelling' : stored;
  // Grace is ours: from the first failure we heard of, kept while it is past due or cancelled while past due.
  const failing = sub.status === 'past_due';
  const grace_end = kept
    ? proUntil
    : failing
      ? (mine?.grace_end ?? now + GRACE_MS)
      : stored === 'ended'
        ? (mine?.grace_end ?? null)
        : null;
  const currency = sub.currency?.toUpperCase();
  const known = isCurrency(currency) ? currency : (mine?.currency ?? 'GBP');
  // Pro's own Price is what the contract says it is. One it was sold at before is whatever that checkout charged, which
  // its metadata keeps: read only while the subscription is still on that Price, so one moved to Pro's shows Pro's.
  const sold = Number(sub.metadata.unit_amount);
  const unitAmount =
    item.price.id !== config.price && Number.isInteger(sold) && sold >= 0 ? sold : PRICES[known];
  // Stripe moves the period on as it bills the renewal, so past due its period is the month not paid for: what was
  // paid for ended where that one starts (seats change with prorations on the next invoice, never a bill of their
  // own, so nothing else makes a subscription past due mid-period).
  const periodStart = item.current_period_start * 1000;
  const unpaidMonth = failing || kept;
  const paidEnd = unpaidMonth ? periodStart : item.current_period_end * 1000;
  const ended = state === 'ended';
  const endedAt = ended ? (mine?.ended_at ?? (sub.ended_at ? sub.ended_at * 1000 : now)) : null;
  const row: SubscriptionRow = {
    owner,
    tier: 'pro',
    state,
    seats: seatsFor(item.quantity ?? 1),
    currency: known,
    unit_amount: unitAmount,
    period_start: unpaidMonth ? Math.min(mine?.period_start ?? paidEnd, paidEnd) : periodStart,
    period_end: paidEnd,
    anchor_day: anchorDayOf(sub.billing_cycle_anchor * 1000),
    grace_end,
    cancel_at_period_end: cancelling ? 1 : 0,
    provider: STRIPE,
    provider_ref: sub.id,
    subscribed_by: mine?.subscribed_by ?? sub.metadata.by ?? '',
    seats_checked_at: mine?.seats_checked_at ?? now,
    ended_at: endedAt,
    // An ending already dismissed stays dismissed; any other change is news.
    ended_seen: ended && mine?.state === 'ended' ? mine.ended_seen : 0,
    // An owner that subscribed before keeps the day it first did.
    created_at: held?.created_at ?? sub.created * 1000,
    updated_at: now,
  };
  return { row, owner };
}

/** Whether `sub` was bought to take over from the subscription `held`: set to end, or renewing until this one came. */
const takesOver = (sub: StripeSubscription, held: SubscriptionRow): boolean =>
  (held.state === 'cancelling' || held.state === 'active') &&
  held.provider_ref !== null &&
  sub.metadata.takes_over === held.provider_ref;

type Synced = { owner: PayerScope; row: SubscriptionRow } | Unsynced;
type Read = { synced: Synced; sub: StripeSubscription | null; payer: PayerRow | null };

// How often a sync starts again because the owner's row was written under it, before it gives up.
const SYNC_TRIES = 3;

/** The subscription as Stripe has it now, or null for one it doesn't have. Throws when Stripe can't be read. */
async function readFromStripe(
  call: StripeCall,
  subscriptionId: string,
): Promise<StripeSubscription | null> {
  try {
    return await call<StripeSubscription>(
      'GET',
      `/subscriptions/${encodeURIComponent(subscriptionId)}`,
    );
  } catch (error) {
    // One Stripe has no such subscription for (another account's id, a test event) is never ours to write; anything
    // else is thrown, for Stripe to send the event again.
    if (error instanceof StripeError && error.status === 404) return null;
    throw error;
  }
}

/**
 * Reads a subscription from Stripe and writes its owner's row. A duplicate (a second live subscription for one
 * owner) is cancelled at once and logged, for the service's owner to refund. Throws when Stripe can't be read, or
 * when the row keeps changing under it, for the webhook to answer 500 and Stripe to send it again.
 */
export async function syncSubscription(
  db: D1Database,
  config: StripeConfig,
  call: StripeCall,
  subscriptionId: string,
  now: number,
): Promise<Synced> {
  for (let tries = 0; tries < SYNC_TRIES; tries++) {
    const read = await trySync(db, config, call, subscriptionId, now);
    if (!read) continue;
    // Stopped again just now: what Stripe holds changed, so it is read and written once more.
    if (await keepStopped(db, call, read, now)) continue;
    return read.synced;
  }
  throw new Error('the subscription kept changing while it was written');
}

/**
 * Holds Stripe to what was promised of a subscription (subscription.md "Whose card pays", and "Stripe": one set to end
 * bills nothing more), each time it is read, so a change made in a billing page left open or by hand never starts a
 * charge again. Answers whether it stopped one that was renewing.
 */
async function keepStopped(
  db: D1Database,
  call: StripeCall,
  { synced, sub, payer }: Read,
  now: number,
): Promise<boolean> {
  if (!sub) return false;
  if (synced === 'replaced') {
    if (!endsByItself(sub)) await stopCharging(call, sub.id);
    return false;
  }
  if (typeof synced === 'string' || STATES[sub.status] === 'ended') return false;
  if (payer?.left_at) {
    if (endsByItself(sub)) return false;
    await stopLeaver(db, call, payer.subscription, synced.row, now);
    return true;
  }
  const ending = synced.row.state === 'cancelling';
  try {
    if (ending) await dropWaitingItems(call, sub);
    if (sub.status === 'past_due') await holdRetries(call, sub, ending);
  } catch (error) {
    // A key that may not: said once a read, and Stripe is not asked to send the event again for it.
    if (!(error instanceof StripeError) || error.status >= 500) throw error;
    console.error('[subscription] a subscription set to end may still be billed: check it', {
      subscription: sub.id,
      error: String(error),
    });
  }
  return false;
}

/** Stops a subscription for the payer who left it (./stop.ts), keeping how long its space stays on Pro where that is
 *  past the month paid for: what is left of grace, or a failed renewal's 7 days for one not yet paid. */
export function stopLeaver(
  db: D1Database,
  call: StripeCall,
  subscription: string,
  row: SubscriptionRow | null,
  now: number,
): Promise<{ over: boolean }> {
  const until = row && (row.grace_end ?? 0) > now ? liveUntil(row) : now + GRACE_MS;
  return stopCharging(call, subscription, () => keepProUntil(db, subscription, until));
}

/** One go at it: null when the owner's row was written by another sync meanwhile, so nothing was written here. */
async function trySync(
  db: D1Database,
  config: StripeConfig,
  call: StripeCall,
  subscriptionId: string,
  now: number,
): Promise<Read | null> {
  let sub = await readFromStripe(call, subscriptionId);
  if (!sub) return { synced: 'not_ours', sub, payer: null };
  // Whose it is comes from Stripe, so the row is read after it. One from before its space was converted names it the old
  // way: every statement below reads either name as the space's (src/spaces.ts `heldSql`).
  const said = sub.metadata?.owner;
  const owner = payerNamed(said);
  const held = owner ? await readSubscription(db, owner) : null;
  // The row already holds this subscription, perhaps from a later read than the one above: Stripe is asked again, so
  // what is written is never older than what the row says.
  if (held?.provider === STRIPE && held.provider_ref === sub.id) {
    sub = await readFromStripe(call, subscriptionId);
    if (!sub) return { synced: 'not_ours', sub, payer: null };
    if (sub.metadata?.owner !== said) return null;
  }
  const payer = await readPayer(db, sub.id);
  const unsynced = (synced: Unsynced): Read => ({ synced, sub, payer });
  // Another person's card has taken its place, so it says nothing of the space any more.
  if (payer?.replaced_at) return unsynced('replaced');
  const made = rowFromStripe(config, sub, held, now, payer?.pro_until ?? null);
  if (made === 'duplicate') {
    console.error(
      '[subscription] a second live Stripe subscription for one owner: cancelled, refund it',
      {
        subscription: sub.id,
      },
    );
    await call(
      'DELETE',
      `/subscriptions/${encodeURIComponent(sub.id)}`,
      {},
      {
        idempotencyKey: `cancel-duplicate-${sub.id}`,
      },
    );
    return unsynced(made);
  }
  if (typeof made === 'string') {
    if (made === 'not_ours')
      console.warn('[subscription] a Stripe subscription that is not ours', {
        subscription: sub.id,
      });
    return unsynced(made);
  }
  const took = held !== null && held.provider_ref !== sub.id && isLive(held, now) ? held : null;
  const by = { subscription: sub.id, provider: STRIPE };
  const becameLive =
    isLive(made.row, now) && !(held && held.provider_ref === sub.id && isLive(held, now));
  const [written] = await db.batch([
    writeSubscriptionStatement(db, made.row, held),
    rememberCustomer(db, made.owner, sub.customer, now),
    // Stripe names it the way it was before it was converted: told the name it has now, next sweep.
    stripeNameDue(db, made.owner),
    // Both land only with the row.
    ...(sub.metadata.payer
      ? [
          notePayerStatement(
            db,
            {
              ...by,
              owner: made.owner,
              account: sub.metadata.payer,
              customer: sub.customer,
              since: payingSince(sub, sub.metadata.payer, sub.metadata.by),
              told: sub.metadata.told_admins === '1',
            },
            now,
          ),
        ]
      : []),
    ...(took ? [replacedStatement(db, took, by, now)] : []),
    ...(becameLive
      ? [clearOpenCheckout(db, made.owner, now), clearTeamRequests(db, made.owner)]
      : []),
  ]);
  if (written!.meta.changes !== 1) return null;
  if (took?.provider === STRIPE && took.provider_ref)
    await stopReplaced(call, sub, { ...took, provider_ref: took.provider_ref });
  return { synced: made, sub, payer };
}

/** The one whose place was taken may still be renewing: stopped at once. The next sweep does it where this can't. */
async function stopReplaced(
  call: StripeCall,
  by: StripeSubscription,
  held: SubscriptionRow & { provider_ref: string },
): Promise<void> {
  // Its month renewed after the new one was to take over at the old month's end: two cards paid for one month.
  const meant = Number(by.metadata.first_charge_at ?? 0) * 1000;
  if (meant > 0 && held.period_start >= meant - 1000)
    console.error('[subscription] a subscription renewed as another card took over: refund one', {
      subscription: held.provider_ref,
      by: by.id,
    });
  try {
    await stopCharging(call, held.provider_ref);
  } catch (error) {
    console.error('[subscription] the card taken over from is not stopped yet: the sweep will', {
      subscription: held.provider_ref,
      error: String(error),
    });
  }
}
