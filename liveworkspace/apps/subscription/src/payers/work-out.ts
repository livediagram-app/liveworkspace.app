// Who pays for the subscriptions from before that was kept (subscription.md "Whose card pays", Subscriptions from before
// this was kept): worked out from what Stripe and this database hold, a few each sweep, and never guessed. One that
// can't be is written down as unknown with why, goes on as before, and is asked about again a day later, so an account
// id set as `payer` in its metadata at Stripe settles it. `scripts/unknown-payers.ts` lists them.

import { readPayerStandings, readTeamPeople } from '@liveworkspace/auth-client';
import { accountCredentials } from '@liveworkspace/auth-client/api-tokens';
import { MOCK } from '../billing/mock';
import { StripeError, type StripeCall, type StripeSubscription } from '../billing/stripe/api';
import { STRIPE } from '../billing/stripe/config';
import { payingSince } from '../billing/stripe/paying-since';
import { stripeOf } from '../billing/stripe/connect';
import { PAYER_RECHECK_EVERY_MS, PAYERS_WORKED_OUT_PER_SWEEP } from '../config';
import { accountsUrl, type Env } from '../env';
import type { SubscriptionRow } from '../subscriptions/state';
import { notePayerStatement, type UnknownWhy } from './store';

export const UNKNOWN_DUE = `SELECT s.* FROM subscriptions s
  LEFT JOIN subscription_payers p ON p.subscription = s.provider_ref
  WHERE s.provider IN ('${STRIPE}', '${MOCK}') AND s.state IN ('active', 'cancelling', 'past_due')
    AND s.provider_ref IS NOT NULL
    AND (p.subscription IS NULL OR (p.account IS NULL AND p.checked_at <= ?))
  ORDER BY COALESCE(p.checked_at, 0) LIMIT ?`;

// A card put in at the checkout is made as it is paid, a moment before the subscription: one much later is another.
const CHECKOUT_CARD_S = 60 * 60;

type Found =
  | { account: string; customer: string | null; since: number | null }
  | { why: UnknownWhy; customer: string | null };

/** The subscription with the card it is charged to, or without it where this key may not read cards. */
async function withCard(call: StripeCall, id: string): Promise<StripeSubscription> {
  const path = `/subscriptions/${encodeURIComponent(id)}`;
  try {
    return await call<StripeSubscription>('GET', path, { expand: ['default_payment_method'] });
  } catch (error) {
    if (!(error instanceof StripeError) || error.status === 404 || error.status >= 500) throw error;
    return call<StripeSubscription>('GET', path);
  }
}

/** The one joined member of a space whose address is the customer's, or null. */
async function byAddress(
  env: Env,
  call: StripeCall,
  row: SubscriptionRow,
  customer: string,
  fetcher: typeof fetch,
): Promise<string | null> {
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials || !row.owner.startsWith('t:')) return null;
  let email: string | null | undefined;
  try {
    ({ email } = await call<{ email?: string | null }>(
      'GET',
      `/customers/${encodeURIComponent(customer)}`,
    ));
  } catch (error) {
    if (!(error instanceof StripeError) || error.status >= 500) throw error;
  }
  const address = email?.trim().toLowerCase();
  if (!address) return null;
  const people = await readTeamPeople(credentials, row.owner.slice(2), fetcher);
  const found = (people?.members ?? []).filter(
    (person) => person.status === 'joined' && person.email?.toLowerCase() === address,
  );
  return found.length === 1 ? (found[0]!.userId ?? null) : null;
}

/** Whose card pays for `row`, or why nobody can say. Throws when Stripe or accounts can't be read, to be tried again. */
async function workOut(
  env: Env,
  call: StripeCall,
  row: SubscriptionRow,
  fetcher: typeof fetch,
): Promise<Found> {
  const sub = await withCard(call, row.provider_ref!);
  const { customer } = sub;
  // Said outright at Stripe: a checkout from since, or somebody settling this one by hand.
  const by = sub.metadata.by || row.subscribed_by;
  const theirs = (account: string): Found => ({
    account,
    customer,
    since: payingSince(sub, account, by),
  });
  if (sub.metadata.payer) return theirs(sub.metadata.payer);
  if (row.owner.startsWith('p:')) return theirs(row.owner.slice(2));
  const card = sub.default_payment_method;
  const made = card && typeof card === 'object' ? card.created : null;
  // Any admin could change it in the billing page they shared, so it may be anybody's.
  if (made !== null && made > sub.created + CHECKOUT_CARD_S)
    return { why: 'card_changed', customer };
  if (!by) {
    const account = await byAddress(env, call, row, customer, fetcher);
    return account ? theirs(account) : { why: 'nobody_named', customer };
  }
  if (made !== null) return theirs(by);
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) throw new Error('accounts can’t be asked');
  const [stands] = await readPayerStandings(
    credentials,
    [{ owner: row.owner, account: by, since: payingSince(sub, by, by) }],
    fetcher,
  );
  if (stands!.standing === 'unknown') throw new Error('accounts can’t say how they stand');
  // Someone who left before anything stopped them, and nothing shows the card is still theirs: a person's to judge.
  return stands!.standing === 'gone' ? { why: 'left_unconfirmed', customer } : theirs(by);
}

/** Works out a few payers. Safe to run again: one known is never changed. Answers how many it settled. */
export async function workOutPayers(
  env: Env,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<number> {
  const db = env.SUBSCRIPTION_DB;
  const { results } = await db
    .prepare(UNKNOWN_DUE)
    .bind(now - PAYER_RECHECK_EVERY_MS, PAYERS_WORKED_OUT_PER_SWEEP)
    .all<SubscriptionRow>();
  if (results.length === 0) return 0;
  const stripe = stripeOf(env, fetcher);
  let settled = 0;
  for (const row of results) {
    try {
      let found: Found;
      // The mock's is whoever pressed Pay. It kept nothing of when.
      if (row.provider === MOCK)
        found = { account: row.subscribed_by, customer: null, since: null };
      else if (stripe) found = await workOut(env, stripe.call, row, fetcher);
      else continue;
      await notePayerStatement(
        db,
        {
          subscription: row.provider_ref!,
          owner: row.owner,
          provider: row.provider,
          account: 'account' in found ? found.account : null,
          why: 'why' in found ? found.why : null,
          customer: found.customer,
          since: 'since' in found ? found.since : null,
        },
        now,
      ).run();
      if ('account' in found) settled++;
      else
        console.warn('[subscription] a subscription’s payer can’t be worked out', {
          subscription: row.provider_ref,
          why: found.why,
        });
    } catch (error) {
      console.warn('[subscription] a payer was not worked out yet', { error: String(error) });
    }
  }
  return settled;
}
