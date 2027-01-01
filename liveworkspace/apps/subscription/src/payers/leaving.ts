// When the person whose card pays leaves the space (subscription.md "Whose card pays"): their card is not charged again,
// Pro runs to the end of the month paid for, and each of the people concerned is told once. As with an owner that is gone
// (src/gone-owners.ts), a nudge from accounts is only a reason to ask it, nothing is stopped without its word `gone`, and
// the hourly sweep makes up for whatever was lost: a nudge, a call to Stripe, an email.

import {
  MAX_OWNER_STANDINGS,
  readPayerStandings,
  type PayerAsked,
  type PayerStanding,
  type PayerStands,
} from '@liveworkspace/auth-client';
import { accountCredentials } from '@liveworkspace/auth-client/api-tokens';
import type { PayerScope } from '@liveworkspace/subscription';
import { closeMockCheckouts, MOCK, openMockCheckoutsBy } from '../billing/mock';
import { isMock } from '../billing/provider';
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
  PAYERS_LET_THROUGH,
  SERVICE_CALL_TIMEOUT_MS,
  STRIPE_CHECKOUT_TTL_MS,
} from '../config';
import { accountsUrl, type Env } from '../env';
import { afterPayerChanged } from '../organisations';
import { atAccounts, canLeaveSql, heldSql } from '../spaces';
import { applyChange, readSubscription } from '../subscriptions/store';
import { tellAboutAdmins, tellAboutCancels, tellAboutLeavers } from './notices';
import { markLeft, noteChecked, type PayerRow } from './store';
import { workOutPayers } from './work-out';

type Paying = Pick<PayerRow, 'subscription' | 'owner'> & {
  account: string;
  since: number | null;
  /** When it renews next, or runs out. */
  period_end: number;
};

// A payer accounts is asked about: of the subscription its owner's row holds now, not ended, and no person's own My Work
// (src/spaces.ts `canLeaveSql`).
const PAYING = `SELECT p.subscription, p.owner, p.account, p.paying_since AS since, s.period_end
  FROM subscription_payers p
  JOIN subscriptions s ON s.owner = p.owner AND s.provider_ref = p.subscription AND s.state != 'ended'
  WHERE p.left_at IS NULL AND p.replaced_at IS NULL AND p.account IS NOT NULL
    AND ${canLeaveSql('p.owner', 'p.account')}`;

export const PAYERS_DUE = `${PAYING} AND p.checked_at <= ? ORDER BY p.checked_at LIMIT ?`;
export const PAYERS_NAMED = `${PAYING} AND p.account IN (SELECT value FROM json_each(?)) LIMIT ?`;
export const PAYERS_OF_OWNERS = `${PAYING} AND p.owner IN (SELECT ${heldSql('value')} FROM json_each(?)) LIMIT ?`;

/** To stop now (never confirmed yet), or to look at again until the provider says it is over. */
export const STOPS_DUE = `SELECT * FROM subscription_payers
  WHERE (left_at IS NOT NULL OR replaced_at IS NOT NULL)
    AND ((left_at IS NOT NULL AND stopped_at IS NULL) OR (over_at IS NULL AND checked_at <= ?))
  ORDER BY checked_at LIMIT ?`;

/** How each of these stands at accounts now, or null when it can't be asked. Never throws. */
async function standingsOf(
  env: Env,
  payers: readonly PayerAsked[],
  fetcher: typeof fetch,
): Promise<PayerStands[] | null> {
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return null;
  const asked = payers.map((payer) => ({ ...payer, owner: atAccounts(payer.owner as PayerScope) }));
  try {
    return await readPayerStandings(credentials, asked, (input, init) =>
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
  { owner, account, paying_since }: Pick<PayerRow, 'owner' | 'account' | 'paying_since'>,
  fetcher: typeof fetch = fetch,
): Promise<PayerStanding> {
  if (account === null) return 'unknown';
  const asked = [{ owner, account, since: paying_since }];
  return (await standingsOf(env, asked, fetcher))?.[0]?.standing ?? 'unknown';
}

type Gone = Paying & { recorded: boolean };
const peopleIn = (payers: readonly Paying[]) => new Set(payers.map((payer) => payer.account)).size;

/**
 * Which of these to act on. A wrong or half-restored accounts database would say `gone` of everyone, so past a few people
 * at once, half or more of those it could answer for is taken as that, and an error is logged. But many may really have
 * gone (the first sweep finds everyone who left before payers were kept), and must not wait for ever: accounts holds a
 * record of a real leaving, which a database that had lost its people would not have. Those go through a few a run, the
 * soonest to renew first, slowly enough for the error to be read. The rest are held, for the owner to look at.
 */
function believed(gone: readonly Gone[], here: readonly Paying[]): readonly Gone[] {
  const people = peopleIn(gone);
  if (people <= GONE_ACCOUNTS_TRUSTED || people * 2 < people + peopleIn(here)) return gone;
  const through = gone
    .filter((payer) => payer.recorded)
    .sort((a, b) => a.period_end - b.period_end)
    .slice(0, PAYERS_LET_THROUGH);
  console.error(
    '[subscription] too many payers read as gone at once: only a few with a record of leaving are stopped each run, and the rest are held. Check the accounts database, and payers:unknown',
    { gone: people, asked: people + peopleIn(here), stopping: through.length },
  );
  return through;
}

/** Asks accounts about these payers and marks the ones it says are gone. Answers how many it marked. */
async function markGone(
  env: Env,
  payers: readonly Paying[],
  now: number,
  fetcher: typeof fetch,
): Promise<number> {
  const db = env.SUBSCRIPTION_DB;
  const gone: Gone[] = [];
  const here: Paying[] = [];
  const unsaid: Paying[] = [];
  for (let at = 0; at < payers.length; at += MAX_OWNER_STANDINGS) {
    const asked = payers.slice(at, at + MAX_OWNER_STANDINGS);
    const standings = await standingsOf(env, asked, fetcher);
    // Out of reach: the rest would wait out the same silence. They are the first the next run asks about.
    if (!standings) break;
    asked.forEach((payer, i) => {
      const { standing, recorded } = standings[i]!;
      if (standing === 'gone') gone.push({ ...payer, recorded });
      else (standing === 'unknown' ? unsaid : here).push(payer);
    });
  }
  const leavers = believed(gone, here);
  let marked = 0;
  for (const payer of leavers) if (await markLeft(db, payer.subscription, now)) marked++;
  // All looked at, the held ones too, so they never keep others from their turn. Theirs comes again next run.
  const list = (payers: readonly Paying[]) =>
    JSON.stringify(payers.map((payer) => payer.subscription));
  const held = gone.filter((payer) => !leavers.includes(payer));
  if (here.length + unsaid.length + held.length > 0)
    await db
      .prepare(
        `UPDATE subscription_payers SET checked_at = ?1, held_at = CASE
             WHEN subscription IN (SELECT value FROM json_each(?3)) THEN COALESCE(held_at, ?1)
             WHEN subscription IN (SELECT value FROM json_each(?4)) THEN held_at END
         WHERE left_at IS NULL AND subscription IN (SELECT value FROM json_each(?2))`,
      )
      .bind(now, list([...here, ...unsaid, ...held]), list(held), list(unsaid))
      .run();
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
  const stripe = stripeOf(env, fetcher);
  // `since`: when it was opened. Someone who was in the space then, and isn't now, has left it.
  const open = stripe
    ? await db
        .prepare(
          `SELECT owner, open_checkout AS session, open_checkout_by AS account, open_checkout_expires - ? AS since
           FROM stripe_customers
           WHERE open_checkout_by IN (SELECT value FROM json_each(?)) AND open_checkout_expires > ?
             AND open_checkout IS NOT NULL AND ${canLeaveSql('owner', 'open_checkout_by')} LIMIT ?`,
        )
        .bind(STRIPE_CHECKOUT_TTL_MS, JSON.stringify(people), now, MAX_OWNER_STANDINGS)
        .all<PayerAsked & { session: string }>()
    : isMock(env)
      ? await openMockCheckoutsBy(db, people, now, MAX_OWNER_STANDINGS)
      : null;
  if (!open || open.results.length === 0) return;
  const standings = await standingsOf(env, open.results, fetcher);
  for (const [i, { session }] of open.results.entries()) {
    const standing = standings?.[i]?.standing;
    if (standing !== 'gone' && standing !== 'member') continue;
    // Kept as the open one either way: the next checkout reads it, so one paid in this moment is still found.
    if (stripe) await expireCheckout(stripe.call, session);
    else await closeMockCheckouts(db, { session }, now).run();
  }
}

/** Asks about these payers now, and stops and tells whatever that turns up. */
async function lookAt(
  env: Env,
  payers: readonly Paying[],
  now: number,
  fetcher: typeof fetch,
): Promise<void> {
  if ((await markGone(env, payers, now, fetcher)) === 0) return;
  await stopDue(env, now, fetcher);
  await tellAboutLeavers(env, now, fetcher);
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
  await lookAt(env, results, now, fetcher);
}

/** These spaces just had a checkout paid, whose payer may have left while it was open, or moved between organisations,
 *  whose payer may have been only the old one's admin. Never throws. */
export async function payersMayHaveLeft(
  env: Env,
  owners: readonly PayerScope[],
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  try {
    const { results } = await env.SUBSCRIPTION_DB.prepare(PAYERS_OF_OWNERS)
      .bind(JSON.stringify(owners), MAX_OWNER_STANDINGS)
      .all<Paying>();
    await lookAt(env, results, now, fetcher);
  } catch (error) {
    console.warn('[subscription] a space’s payer was not checked', { error: String(error) });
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
    swept.told += await tellAboutAdmins(env, now, fetcher);
    swept.told += await tellAboutCancels(env, now, fetcher);
  } catch (error) {
    console.error('[subscription] the payers’ sweep failed', { error: String(error) });
  }
  return swept;
}

/** What an account pays for that goes on without it, for accounts to tell it as it closes: never their own My Work, which
 *  goes with it. A space made for them that nobody else is in goes too: accounts leaves it out. */
export async function paidBy(
  db: D1Database,
  account: string,
): Promise<{ owner: PayerScope; subscription: string }[]> {
  const { results } = await db
    .prepare(PAYERS_NAMED)
    .bind(JSON.stringify([account]), MAX_OWNER_STANDINGS)
    .all<Paying>();
  return results.map(({ owner, subscription }) => ({ owner: atAccounts(owner), subscription }));
}
