// A subscription whose owner is gone is cancelled straight away (subscription.md "When the owner is deleted"): an
// account closed, a team deleted, an organisation deleted. The hourly sweep asks accounts which owners are gone, and
// accounts' poke right after a deletion (`POST /owners-gone`) has it asked at once. The poke is never believed: it only
// names owners to ask about. Nothing is cancelled without accounts saying, of that owner, `gone`.

import { MAX_OWNER_STANDINGS, readOwnerStandings } from '@liveworkspace/auth-client';
import { accountCredentials } from '@liveworkspace/auth-client/api-tokens';
import {
  isPayerScope,
  organisationIdOf,
  organisationScope,
  sameSpace,
  teamScope,
  type PayerScope,
} from '@liveworkspace/subscription';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { MOCK } from './billing/mock';
import { StripeError, type StripeSubscription } from './billing/stripe/api';
import { STRIPE } from './billing/stripe/config';
import { stripeOf, type Stripe } from './billing/stripe/connect';
import { syncSubscription } from './billing/stripe/sync';
import {
  GONE_ACCOUNTS_TRUSTED,
  GONE_CANCELS_PER_RUN,
  GONE_CHECK_EVERY_MS,
  GONE_CHECKS_PER_SWEEP,
  PEOPLE_PER_POKE,
} from './config';
import { accountsUrl, type Env } from './env';
import { json, methodNotAllowed, notFound, badRequest, readObject } from './http';
import { convertOwnSpace } from './own-spaces/convert';
import { payersMayHaveLeft, peopleMayHaveLeft } from './payers/leaving';
import { heldSql } from './spaces';
import { endMirrorsStatement, ORGANISATION_PROVIDER } from './subscriptions/store';

/** Where accounts pokes (`${API_PATH}/owners-gone`; liveworkspace/apps/accounts/src/billing-poke.ts). */
export const OWNERS_GONE_PATH = '/owners-gone';

const isAccountId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);

/** A row not ended, as far as this file reads it. */
type Held = { owner: PayerScope; provider: string; provider_ref: string | null };

const HELD = `SELECT owner, provider, provider_ref FROM subscriptions
  WHERE state IN ('active', 'cancelling', 'past_due')`;
export const COUNT_HELD = `SELECT COUNT(*) AS n FROM subscriptions
  WHERE state IN ('active', 'cancelling', 'past_due')`;
export const PAGE_HELD = `${HELD} ORDER BY owner LIMIT ? OFFSET ?`;

/** The owners among `held` accounts says are gone, and how many accounts (people) it answered for. An owner it did not
 *  answer for, or could not place, is never among them. */
async function goneAmong(
  env: Env,
  held: readonly Held[],
  fetcher: typeof fetch,
): Promise<{ gone: Held[]; accountsAnswered: number }> {
  const gone: Held[] = [];
  let accountsAnswered = 0;
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return { gone, accountsAnswered };
  for (let at = 0; at < held.length; at += MAX_OWNER_STANDINGS) {
    const asked = held.slice(at, at + MAX_OWNER_STANDINGS);
    try {
      const standings = await readOwnerStandings(
        credentials,
        asked.map((row) => row.owner),
        fetcher,
      );
      for (const row of asked) {
        const standing = standings.get(row.owner);
        if (row.owner.startsWith('p:') && (standing === 'here' || standing === 'gone'))
          accountsAnswered++;
        if (standing === 'gone') gone.push(row);
      }
    } catch (error) {
      console.warn('[subscription] owners could not be checked', { error: String(error) });
      // Accounts is out of reach: the rest would wait out the same silence. The next run asks again.
      break;
    }
  }
  return { gone, accountsAnswered };
}

/**
 * A closed account leaves no row at accounts, so "gone" there is an absence, and a wrong or half-restored database
 * would say it of everyone. Past a few at once, half or more of the accounts asked about reading as gone is taken as
 * that: none of them is acted on, and the log says so. A team's and an organisation's deletion is a date on its row,
 * which no such database would show, so they are not held back.
 */
function believable(gone: readonly Held[], accountsAnswered: number): readonly Held[] {
  const accounts = gone.filter((row) => row.owner.startsWith('p:')).length;
  if (accounts <= GONE_ACCOUNTS_TRUSTED || accounts * 2 < accountsAnswered) return gone;
  console.error(
    '[subscription] too many accounts read as gone at once: none of their subscriptions was cancelled. Check the accounts database',
    { gone: accounts, asked: accountsAnswered },
  );
  return gone.filter((row) => !row.owner.startsWith('p:'));
}

/**
 * A My Work not converted yet whose person is gone, but whose space accounts has as an ordinary one by now, with other
 * people in it: it outlives them. It is converted here, so its Pro stays and their card is stopped as any payer's who
 * left. Answers the ones that do go: their space went with them, or there never was one but My Work.
 */
async function goneWithTheirSpace(
  env: Env,
  gone: readonly Held[],
  now: number,
  fetcher: typeof fetch,
): Promise<Held[]> {
  const people = gone.filter((row) => row.owner.startsWith('p:'));
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (people.length === 0 || !credentials) return [...gone];
  const spaceOf = (row: Held) => teamScope(myWorkId(row.owner.slice(2)));
  const going = new Set<Held>(gone);
  for (let at = 0; at < people.length; at += MAX_OWNER_STANDINGS) {
    const asked = people.slice(at, at + MAX_OWNER_STANDINGS);
    const standings = await readOwnerStandings(credentials, asked.map(spaceOf), fetcher).catch(
      (error: unknown) => {
        console.warn('[subscription] spaces could not be checked', { error: String(error) });
        return null;
      },
    );
    for (const row of asked) {
      const standing = standings?.get(spaceOf(row));
      if (standing === 'gone' || standing === 'unknown') continue;
      // Here, or accounts could not say, which the next run asks again.
      going.delete(row);
      const person = row.owner.slice(2);
      if (standing === 'here')
        await convertOwnSpace(env.SUBSCRIPTION_DB, person, myWorkId(person), now);
    }
  }
  return [...going];
}

/** Marks a row ended now, if it still holds the subscription it was read with. */
async function endRow(db: D1Database, row: Held, now: number): Promise<void> {
  await db
    .prepare(
      `UPDATE subscriptions SET state = 'ended', ended_at = ?1, updated_at = ?1
       WHERE owner = ?2 AND provider = ?3 AND provider_ref IS ?4 AND state != 'ended'`,
    )
    .bind(now, row.owner, row.provider, row.provider_ref)
    .run();
}

/** The call's answer, or null when Stripe has no such subscription. */
async function unlessMissing<T>(answer: Promise<T>): Promise<T | null> {
  try {
    return await answer;
  } catch (error) {
    if (error instanceof StripeError && error.status === 404) return null;
    throw error;
  }
}

/**
 * Cancels a Stripe subscription now, with Stripe's defaults: no last invoice, no proration and no refund. Then the row
 * is written from what Stripe holds. One already cancelled, or that Stripe no longer has, is done. Throws when Stripe
 * can't be read or won't cancel, for the next run to try again.
 */
async function cancelAtStripe(
  env: Env,
  stripe: NonNullable<Stripe>,
  row: Held & { provider_ref: string },
  now: number,
): Promise<void> {
  const db = env.SUBSCRIPTION_DB;
  const path = `/subscriptions/${encodeURIComponent(row.provider_ref)}`;
  const sub = await unlessMissing(stripe.call<StripeSubscription>('GET', path));
  if (!sub) return endRow(db, row, now);
  const owner = sub.metadata?.owner;
  // Either name of a person's own space is that space.
  if (!isPayerScope(owner) || !sameSpace(owner, row.owner)) {
    // Another owner's by now (an organisation's billing moved in a merge): only this row is over.
    if (isPayerScope(owner)) return endRow(db, row, now);
    throw new Error('the subscription names no owner');
  }
  // A DELETE is idempotent of itself. An Idempotency-Key would only have Stripe repeat a failure for a day.
  if (sub.status !== 'canceled' && sub.status !== 'incomplete_expired')
    await unlessMissing(stripe.call('DELETE', path));
  const synced = await syncSubscription(db, stripe.config, stripe.call, row.provider_ref, now);
  // Cancelled, but not in a shape the sync writes (a Price since replaced): the row ends all the same.
  if (typeof synced === 'string') await endRow(db, row, now);
}

/** Ends one gone owner's subscription. False when it could not be, for the next run. Never throws. */
async function endSubscription(env: Env, stripe: Stripe, row: Held, now: number): Promise<boolean> {
  const db = env.SUBSCRIPTION_DB;
  try {
    if (row.provider === STRIPE) {
      if (!stripe || !row.provider_ref) throw new Error('Stripe is not configured');
      await cancelAtStripe(env, stripe, { ...row, provider_ref: row.provider_ref }, now);
    } else if (row.provider === MOCK || row.provider === ORGANISATION_PROVIDER) {
      // Nobody is charged by either: a covered team's row only mirrors its organisation's.
      await endRow(db, row, now);
    } else throw new Error(`no provider ${row.provider}`);
    // An organisation's teams lose what it paid for with it.
    const organisation = organisationIdOf(row.owner);
    if (organisation) await endMirrorsStatement(db, organisationScope(organisation), [], now).run();
    return true;
  } catch (error) {
    console.error('[subscription] a gone owner’s subscription could not be cancelled', {
      kind: row.owner.slice(0, 1),
      error: String(error),
    });
    return false;
  }
}

/** Asks accounts about these rows' owners and ends what the gone ones held, up to the cap. `turn` moves which go first
 *  when there are more, so ones that keep failing can't hold back the rest. Answers how many ended. */
async function endGone(
  env: Env,
  held: readonly Held[],
  now: number,
  fetcher: typeof fetch,
  turn = 0,
): Promise<number> {
  if (held.length === 0) return 0;
  const { gone, accountsAnswered } = await goneAmong(env, held, fetcher);
  const believed = await goneWithTheirSpace(env, believable(gone, accountsAnswered), now, fetcher);
  if (believed.length === 0) return 0;
  const from = (turn * GONE_CANCELS_PER_RUN) % believed.length;
  const batch = [...believed.slice(from), ...believed.slice(0, from)].slice(
    0,
    GONE_CANCELS_PER_RUN,
  );
  const stripe = stripeOf(env, fetcher);
  let ended = 0;
  for (const row of batch) if (await endSubscription(env, stripe, row, now)) ended++;
  if (ended > 0) console.info('[subscription] ended for owners that are gone', { ended });
  return ended;
}

/** Ends what these owners hold, for those of them accounts says are gone. */
export async function endGoneOwners(
  env: Env,
  owners: readonly PayerScope[],
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<number> {
  const { results } = await env.SUBSCRIPTION_DB.prepare(
    `${HELD} AND owner IN (SELECT ${heldSql('value')} FROM json_each(?))`,
  )
    .bind(JSON.stringify(owners))
    .all<Held>();
  return endGone(env, results, now, fetcher);
}

/**
 * The sweep's: every owner of a subscription not ended, asked about hourly. Past GONE_CHECKS_PER_SWEEP of them each run
 * takes the next page, by the hour, so all are reached in turn with nothing kept. Never throws.
 */
export async function sweepGoneOwners(
  env: Env,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<number> {
  const db = env.SUBSCRIPTION_DB;
  try {
    const total = (await db.prepare(COUNT_HELD).first<{ n: number }>())?.n ?? 0;
    const turn = Math.floor(now / GONE_CHECK_EVERY_MS);
    const pages = Math.max(1, Math.ceil(total / GONE_CHECKS_PER_SWEEP));
    const { results } = await db
      .prepare(PAGE_HELD)
      .bind(GONE_CHECKS_PER_SWEEP, (turn % pages) * GONE_CHECKS_PER_SWEEP)
      .all<Held>();
    return await endGone(env, results, now, fetcher, Math.floor(turn / pages));
  } catch (error) {
    console.error('[subscription] the gone owners’ sweep failed', { error: String(error) });
    return 0;
  }
}

/**
 * `POST /owners-gone` `{ owners?, people? }`: accounts' word that these owners may be gone, or that these people may have
 * left something their card pays for (./payers/leaving.ts), taken only as a reason to ask it. It carries
 * no key, so it says nothing back about any owner, and it is no route for the internet: Cloudflare puts
 * CF-Connecting-IP on every request from outside, and a service binding's has none.
 */
export async function handleOwnersGone(
  request: Request,
  env: Env,
  waitUntil?: (work: Promise<unknown>) => void,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  if (request.headers.has('CF-Connecting-IP')) return notFound();
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const body = await readObject(request);
  const named = Array.isArray(body?.owners) ? body.owners : null;
  const people = Array.isArray(body?.people) ? [...new Set(body.people.filter(isAccountId))] : null;
  if (!named && !people) return badRequest();
  const owners = [...new Set((named ?? []).filter(isPayerScope))].slice(0, MAX_OWNER_STANDINGS);
  const now = Date.now();
  // One after the other: what an owner that is gone paid for ends at once, whoever else has left.
  const work = (async () => {
    if (owners.length > 0) {
      await endGoneOwners(env, owners, now, fetcher);
      // One still here moved between organisations: whoever pays may have no part in it now.
      await payersMayHaveLeft(env, owners, now, fetcher);
    }
    await peopleMayHaveLeft(env, (people ?? []).slice(0, PEOPLE_PER_POKE), now, fetcher);
  })().catch((error: unknown) =>
    console.error('[subscription] a gone owner’s check failed', { error: String(error) }),
  );
  if (waitUntil) waitUntil(work);
  else await work;
  return json({ received: true }, { status: 202 });
}
