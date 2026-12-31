// Telling Stripe what a person's own space is called since it was converted, or put back (003-accounts/own-space.md). A
// subscription there names its owner in its metadata, and is read by either name (src/spaces.ts `heldSql`), so nothing
// waits on this: it is done after the rows have moved, and again by the sweep until Stripe has taken it.

import { readTeamPeople } from '@liveworkspace/auth-client';
import { accountCredentials } from '@liveworkspace/auth-client/api-tokens';
import type { OwnerScope } from '@liveworkspace/subscription';
import { StripeError, type StripeSubscription } from '../billing/stripe/api';
import { stripeOf } from '../billing/stripe/connect';
import { OWN_SPACES_TOLD_PER_SWEEP, SERVICE_CALL_TIMEOUT_MS } from '../config';
import { accountsUrl, type Env } from '../env';
import { heldSql, spaceOfOwner } from '../spaces';

/** What became of it: nothing at Stripe to name, it has the name, or it will be tried again. */
export type StripeNamed = 'none' | 'done' | 'pending';

const MY_WORK = 'Pro: My Work';

/** The words its invoices use, where they no longer fit the space, or null to leave them. */
async function descriptionFor(
  env: Env,
  sub: StripeSubscription,
  owner: OwnerScope,
  fetcher: typeof fetch,
): Promise<string | null> {
  if (owner.startsWith('p:'))
    return sub.description?.startsWith('Pro: ') && sub.description !== MY_WORK ? MY_WORK : null;
  if (sub.description !== MY_WORK) return null;
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return null;
  const people = await readTeamPeople(credentials, spaceOfOwner(owner), (input, init) =>
    fetcher(input, { ...init, signal: AbortSignal.timeout(SERVICE_CALL_TIMEOUT_MS) }),
  );
  const name = people?.team.name.trim();
  return name ? `Pro: ${name}` : null;
}

/** Has Stripe name the space made for `personId` as its rows do now. Never throws. */
export async function nameAtStripe(
  env: Env,
  personId: string,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<StripeNamed> {
  const db = env.SUBSCRIPTION_DB;
  const made = `p:${personId}`;
  const [found] = (
    await db
      .prepare(
        `SELECT s.owner, s.provider_ref AS subscription, d.person_id IS NOT NULL AS due
         FROM subscriptions s LEFT JOIN own_space_stripe d ON d.person_id = ?2
         WHERE s.owner = ${heldSql('?1')} AND s.provider = 'stripe' AND s.state != 'ended'
           AND s.provider_ref IS NOT NULL`,
      )
      .bind(made, personId)
      .all<{ owner: OwnerScope; subscription: string; due: number }>()
  ).results;
  if (!found) {
    await db.prepare('DELETE FROM own_space_stripe WHERE person_id = ?').bind(personId).run();
    return 'none';
  }
  if (!found.due) return 'done';
  const { owner, subscription } = found;
  try {
    const stripe = stripeOf(env, fetcher);
    if (!stripe) throw new Error('Stripe is not configured');
    const path = `/subscriptions/${encodeURIComponent(subscription)}`;
    const sub = await stripe.call<StripeSubscription>('GET', path).catch((error: unknown): null => {
      if (error instanceof StripeError && error.status === 404) return null;
      throw error;
    });
    if (sub && sub.status !== 'canceled') {
      // The owner first: the words on an invoice can wait for accounts, and nothing else can.
      if (sub.metadata?.owner !== owner) await stripe.call('POST', path, { metadata: { owner } });
      const description = await descriptionFor(env, sub, owner, fetcher);
      if (description) await stripe.call('POST', path, { description });
    }
    // Unless it was converted or put back meanwhile: then it is that name's turn.
    const told = await db
      .prepare(`DELETE FROM own_space_stripe WHERE person_id = ?2 AND ${heldSql('?1')} = ?3`)
      .bind(made, personId, owner)
      .run();
    return told.meta.changes === 1 ? 'done' : 'pending';
  } catch (error) {
    console.warn('[subscription] Stripe has not taken a space’s new name: trying again next run', {
      subscription,
      error: String(error),
    });
    // Behind the others next time, so one that keeps failing holds none of them back.
    await db
      .prepare('UPDATE own_space_stripe SET tried_at = ? WHERE person_id = ?')
      .bind(now, personId)
      .run();
    return 'pending';
  }
}

/** The sweep's: the ones Stripe has not taken, tried longest ago first. Answers how many it took. */
export async function nameDueAtStripe(
  env: Env,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<number> {
  const { results } = await env.SUBSCRIPTION_DB.prepare(
    'SELECT person_id FROM own_space_stripe ORDER BY tried_at LIMIT ?',
  )
    .bind(OWN_SPACES_TOLD_PER_SWEEP)
    .all<{ person_id: string }>();
  let told = 0;
  for (const { person_id } of results)
    if ((await nameAtStripe(env, person_id, now, fetcher)) === 'done') told++;
  return told;
}
