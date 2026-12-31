// When the person whose card pays leaves the space (subscription.md "Whose card pays"): their card is not charged again,
// Pro runs to the end of the month paid for, and each of the people concerned is told once. As with an owner that is gone
// (src/gone-owners.ts), a nudge from accounts is only a reason to ask it, nothing is stopped without its word `gone`, and
// the hourly sweep makes up for whatever was lost: a nudge, a call to Stripe, an email.

import { MAX_OWNER_STANDINGS, readPayerStandings } from '@liveworkspace/auth-client';
import { accountCredentials } from '@liveworkspace/auth-client/api-tokens';
import type { PayerScope } from '@liveworkspace/subscription';
import { MOCK } from '../billing/mock';
import { StripeError } from '../billing/stripe/api';
import { STRIPE } from '../billing/stripe/config';
import { stripeOf, type Stripe } from '../billing/stripe/connect';
import { expireCheckout } from '../billing/stripe/provider';
import { stopCharging } from '../billing/stripe/stop';
import { stopLeaver, syncSubscription } from '../billing/stripe/sync';
import {
  GONE_ACCOUNTS_TRUSTED,
  PAYER_CHECKS_PER_SWEEP,
  PAYER_RECHECK_EVERY_MS,
  PAYER_STOPS_PER_RUN,
  SERVICE_CALL_TIMEOUT_MS,
} from '../config';
import { accountsUrl, type Env } from '../env';
import { afterPayerChanged } from '../organisations';
import { applyChange, readSubscription } from '../subscriptions/store';
import { tellAboutLeavers } from './notices';
import { markLeft, noteChecked, type PayerRow } from './store';
import { workOutPayers } from './work-out';

type Paying = Pick<PayerRow, 'subscription' | 'owner'> & { account: string };

// A payer accounts is asked about: of the subscription its owner's row holds now, not ended, and nobody's My Work, whose
// owner going is another matter (gone-owners.ts).
const PAYING = `SELECT p.subscription, p.owner, p.account FROM subscription_payers p
  JOIN subscriptions s ON s.owner = p.owner AND s.provider_ref = p.subscription AND s.state != 'ended'
  WHERE p.left_at IS NULL AND p.replaced_at IS NULL AND p.account IS NOT NULL AND p.owner NOT LIKE 'p:%'`;

export const PAYERS_DUE = `${PAYING} AND p.checked_at <= ? ORDER BY p.checked_at LIMIT ?`;
export const PAYERS_NAMED = `${PAYING} AND p.account IN (SELECT value FROM json_each(?)) LIMIT ?`;
const PAYER_OF_OWNER = `${PAYING} AND p.owner = ? LIMIT ?`;

/** To stop now (never confirmed yet), or to look at again until the provider says it is over. */
export const STOPS_DUE = `SELECT * FROM subscription_payers
  WHERE (left_at IS NOT NULL OR replaced_at IS NOT NULL)
    AND ((left_at IS NOT NULL AND stopped_at IS NULL) OR (over_at IS NULL AND checked_at <= ?))
  ORDER BY checked_at LIMIT ?`;

/** How each of these stands at accounts now, or null when it can't be asked. Never throws. */
async function standingsOf(
  env: Env,
  payers: readonly { owner: string; account: string }[],
  fetcher: typeof fetch,
): Promise<Awaited<ReturnType<typeof readPayerStandings>> | null> {
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return null;
  try {
    return await readPayerStandings(credentials, payers, (input, init) =>
      fetcher(input, { ...init, signal: AbortSignal.timeout(SERVICE_CALL_TIMEOUT_MS) }),
    );
  } catch (error) {
    console.warn('[subscription] payers could not be checked', { error: String(error) });
    return null;
  }
}

/** One person's standing to what they pay for, for a page of theirs about to be opened. */
export async function payerStandingNow(
  env: Env,
  owner: PayerScope,
  account: string,
  fetcher: typeof fetch = fetch,
): Promise<'admin' | 'member' | 'gone' | 'unknown'> {
  return (await standingsOf(env, [{ owner, account }], fetcher))?.[0] ?? 'unknown';
}

/** Asks accounts about these payers and marks the ones it says are gone. Answers how many it marked. */
async function markGone(
  env: Env,
  payers: readonly Paying[],
  now: number,
  fetcher: typeof fetch,
): Promise<number> {
  const db = env.SUBSCRIPTION_DB;
  const gone: Paying[] = [];
  const here: Paying[] = [];
  for (let at = 0; at < payers.length; at += MAX_OWNER_STANDINGS) {
    const asked = payers.slice(at, at + MAX_OWNER_STANDINGS);
    const standings = await standingsOf(env, asked, fetcher);
    // Out of reach: the rest would wait out the same silence. They are the first the next run asks about.
    if (!standings) break;
    asked.forEach((payer, i) => (standings[i] === 'gone' ? gone : here).push(payer));
  }
  if (here.length > 0)
    await db
      .prepare(
        `UPDATE subscription_payers SET checked_at = ?
         WHERE left_at IS NULL AND subscription IN (SELECT value FROM json_each(?))`,
      )
      .bind(now, JSON.stringify(here.map((payer) => payer.subscription)))
      .run();
  // A wrong or half-restored database would say it of everyone, as with owners that are gone.
  if (gone.length > GONE_ACCOUNTS_TRUSTED && gone.length * 2 >= gone.length + here.length) {
    console.error(
      '[subscription] too many payers read as gone at once: none was stopped. Check the accounts database',
      { gone: gone.length, asked: gone.length + here.length },
    );
    return 0;
  }
  let marked = 0;
  for (const payer of gone) if (await markLeft(db, payer.subscription, now)) marked++;
  return marked;
}

/** Stops one at its provider and writes the space's row from it. Throws when it can't be confirmed. */
async function stopOne(
  env: Env,
  stripe: Stripe,
  payer: PayerRow,
  now: number,
  fetcher: typeof fetch,
): Promise<void> {
  const db = env.SUBSCRIPTION_DB;
  const held = await readSubscription(db, payer.owner);
  const row = held?.provider_ref === payer.subscription ? held : null;
  if (payer.provider === MOCK) {
    // Cancelled already, or ended: refused, and just as well.
    if (row && row.state !== 'cancelling')
      await applyChange(db, payer.owner, { kind: 'cancel' }, now);
    await noteChecked(db, payer.subscription, { stopped: true, over: true }, now);
  } else if (payer.provider === STRIPE) {
    if (!stripe) throw new Error('Stripe is not configured');
    const { over } = payer.replaced_at
      ? await stopCharging(stripe.call, payer.subscription)
      : await stopLeaver(db, stripe.call, payer.subscription, row, now);
    if (row) await syncSubscription(db, stripe.config, stripe.call, payer.subscription, now);
    await noteChecked(db, payer.subscription, { stopped: payer.left_at !== null, over }, now);
  } else throw new Error(`no provider ${payer.provider}`);
  // An organisation's spaces follow it.
  if (row) await afterPayerChanged(env, payer.owner, now, fetcher);
}

/** Stops what is due, up to a run's most, the ones looked at longest ago first, then tells who is to be told. */
async function stopDue(env: Env, now: number, fetcher: typeof fetch): Promise<number> {
  const db = env.SUBSCRIPTION_DB;
  const { results } = await db
    .prepare(STOPS_DUE)
    .bind(now - PAYER_RECHECK_EVERY_MS, PAYER_STOPS_PER_RUN)
    .all<PayerRow>();
  const stripe = stripeOf(env, fetcher);
  let stopped = 0;
  for (const payer of results) {
    try {
      await stopOne(env, stripe, payer, now, fetcher);
      stopped++;
    } catch (error) {
      // Behind the others next time, so one that keeps failing holds none of them back.
      await noteChecked(db, payer.subscription, { stopped: false, over: false }, now);
      console.error(
        '[subscription] a payer who left could still be charged: trying again next run',
        {
          subscription: payer.subscription,
          error: String(error),
          ...(error instanceof StripeError ? { code: error.code } : {}),
        },
      );
    }
  }
  return stopped;
}

/** Closes the checkouts these people have open for a space they are no longer an admin of. */
async function closeCheckouts(
  env: Env,
  people: readonly string[],
  now: number,
  fetcher: typeof fetch,
): Promise<void> {
  const db = env.SUBSCRIPTION_DB;
  const { results } = await db
    .prepare(
      `SELECT owner, open_checkout AS session, open_checkout_by AS account FROM stripe_customers
       WHERE open_checkout_by IN (SELECT value FROM json_each(?)) AND open_checkout_expires > ?
         AND open_checkout IS NOT NULL AND owner NOT LIKE 'p:%' LIMIT ?`,
    )
    .bind(JSON.stringify(people), now, MAX_OWNER_STANDINGS)
    .all<{ owner: PayerScope; session: string; account: string }>();
  const stripe = stripeOf(env, fetcher);
  if (!stripe || results.length === 0) return;
  const standings = await standingsOf(env, results, fetcher);
  for (const [i, open] of results.entries()) {
    if (standings?.[i] !== 'gone' && standings?.[i] !== 'member') continue;
    // Kept as the open one either way: the next checkout reads it, so one paid in this moment is still found.
    await expireCheckout(stripe.call, open.session);
  }
}

/** Accounts' nudge: these people may have left something they pay for. */
export async function peopleMayHaveLeft(
  env: Env,
  people: readonly string[],
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  if (people.length === 0) return;
  await closeCheckouts(env, people, now, fetcher).catch((error: unknown) =>
    console.warn('[subscription] a leaver’s checkout was not closed', { error: String(error) }),
  );
  const { results } = await env.SUBSCRIPTION_DB.prepare(PAYERS_NAMED)
    .bind(JSON.stringify(people), PAYER_CHECKS_PER_SWEEP)
    .all<Paying>();
  if ((await markGone(env, results, now, fetcher)) === 0) return;
  await stopDue(env, now, fetcher);
  await tellAboutLeavers(env, now, fetcher);
}

/** A checkout just paid: whoever paid it may have left while it was open. Never throws. */
export async function payerJustPaid(
  env: Env,
  owner: PayerScope,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  try {
    const { results } = await env.SUBSCRIPTION_DB.prepare(PAYER_OF_OWNER)
      .bind(owner, 1)
      .all<Paying>();
    if ((await markGone(env, results, now, fetcher)) === 0) return;
    await stopDue(env, now, fetcher);
    await tellAboutLeavers(env, now, fetcher);
  } catch (error) {
    console.warn('[subscription] a new payer was not checked', { error: String(error) });
  }
}

export type PayersSwept = { workedOut: number; left: number; stopped: number; told: number };

/** The sweep's: works out payers from before they were kept, asks about each, stops and checks what is due, and sends
 *  what is to be sent. Never throws. */
export async function sweepPayers(
  env: Env,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<PayersSwept> {
  const swept: PayersSwept = { workedOut: 0, left: 0, stopped: 0, told: 0 };
  try {
    swept.workedOut = await workOutPayers(env, now, fetcher);
    const { results } = await env.SUBSCRIPTION_DB.prepare(PAYERS_DUE)
      .bind(now, PAYER_CHECKS_PER_SWEEP)
      .all<Paying>();
    swept.left = await markGone(env, results, now, fetcher);
    swept.stopped = await stopDue(env, now, fetcher);
    swept.told = await tellAboutLeavers(env, now, fetcher);
  } catch (error) {
    console.error('[subscription] the payers’ sweep failed', { error: String(error) });
  }
  return swept;
}

/** What an account pays for that goes on without it, for accounts to tell it as it closes: never its My Work, which goes
 *  with it. */
export async function paidBy(
  db: D1Database,
  account: string,
): Promise<{ owner: PayerScope; subscription: string }[]> {
  const { results } = await db
    .prepare(PAYERS_NAMED)
    .bind(JSON.stringify([account]), MAX_OWNER_STANDINGS)
    .all<Paying>();
  return results.map(({ owner, subscription }) => ({ owner, subscription }));
}
