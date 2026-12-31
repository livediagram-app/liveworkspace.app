// Organisations pay for their teams (liveworkspace/docs/specs/019-subscription/subscription.md "Organisations"). The
// organisation's own subscription is its row in `subscriptions` (owner o:<id>), written by the billing provider as a
// team's is. Each team it covers gets a row of its own (owner t:<teamId>, provider `organisation`, provider_ref
// o:<id>) mirroring it, so everything that reads a team's tier reads a covered team as Pro. This file keeps
// those rows, and the organisation's seats, in step with accounts.

import {
  organisationScope,
  seatsFor,
  teamScope,
  type OrganisationScope,
  type OwnerScope,
} from '@liveworkspace/subscription';
import {
  readOrganisationBilling,
  tellOrganisationBilling,
  type OrganisationBillingRead,
} from '@liveworkspace/auth-client';
import { accountCredentials } from '@liveworkspace/auth-client/api-tokens';
import { MOCK } from './billing/mock';
import { STRIPE } from './billing/stripe/config';
import { stripeOf, type Stripe } from './billing/stripe/connect';
import { setStripeSeats } from './billing/stripe/provider';
import { syncSubscription } from './billing/stripe/sync';
import { SERVICE_CALL_TIMEOUT_MS } from './config';
import { accountsUrl, type Env } from './env';
import { endGoneOwners } from './gone-owners';
import { refusal } from './http';
import { handedToStatements } from './payers/store';
import { isLive, stateAt, type SubscriptionRow } from './subscriptions/state';
import {
  applyChange,
  endMirrorsStatement,
  ORGANISATION_PROVIDER,
  readSubscription,
  subscriptionsOf,
  writeSubscriptionStatement,
} from './subscriptions/store';

/** How many organisations the hourly sweep keeps in step a run. */
export const ORGANISATION_SYNCS_PER_SWEEP = 20;
/** How long an organisation goes unread before the sweep reads it again: under the hourly cron's own hour, so a run a
 *  moment early never leaves one for the next. */
export const ORGANISATION_SYNC_EVERY_MS = 30 * 60 * 1000;
/** An organisation's most teams (accounts' MAX_TEAMS_PER_ORGANISATION). */
const TEAMS_MAX = 200;
/** Owners a statement reads at once: D1 binds no more than 100. */
const OWNERS_PER_READ = 90;

export type Coverage = { all: boolean; chosen: string[] };

/** Which teams an organisation pays for: all of them until it chooses. */
export async function readCoverage(db: D1Database, owner: OrganisationScope): Promise<Coverage> {
  const [billing, teams] = await db.batch<{ all_teams?: number; team?: string }>([
    db.prepare('SELECT all_teams FROM organisation_billing WHERE organisation = ?').bind(owner),
    db
      .prepare('SELECT team FROM organisation_teams WHERE organisation = ? LIMIT ?')
      .bind(owner, TEAMS_MAX),
  ]);
  const row = billing?.results[0];
  return {
    all: row ? row.all_teams === 1 : true,
    chosen: (teams?.results ?? []).flatMap((r) =>
      r.team?.startsWith('t:') ? [r.team.slice(2)] : [],
    ),
  };
}

/** What accounts has of an organisation now: its teams, admins and seats; `not_found` when it has none (deleted or
 *  merged away); `unknown` when accounts can't say, for the caller to refuse or try again, never to guess. */
export async function organisationNow(
  env: Env,
  organisationId: string,
  covered: 'all' | readonly string[],
  fetcher: typeof fetch = fetch,
): Promise<OrganisationBillingRead | 'not_found' | 'unknown'> {
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return 'unknown';
  try {
    const read = await readOrganisationBilling(
      credentials,
      organisationId,
      covered,
      (input, init) =>
        fetcher(input, { ...init, signal: AbortSignal.timeout(SERVICE_CALL_TIMEOUT_MS) }),
    );
    return read ?? 'not_found';
  } catch (error) {
    console.warn('[subscription] organisation read failed', { error: String(error) });
    return 'unknown';
  }
}

/** Why `userId` may not run an organisation's billing now, or null when they may: one of its admins, as accounts
 *  has them this moment. */
export async function organisationAdminRefusal(
  env: Env,
  organisationId: string,
  userId: string,
  fetcher: typeof fetch = fetch,
): Promise<Response | null> {
  const read = await organisationNow(env, organisationId, [], fetcher);
  if (read === 'unknown') return refusal('accounts_unavailable', { 'Retry-After': '5' });
  if (read === 'not_found') return refusal('not_found');
  return read.admins.includes(userId) ? null : refusal('not_organisation_admin');
}

/** An audit line for the organisation's log, through accounts. Never throws: the change is made whether or not the
 *  log hears of it. */
export async function tellBilling(
  env: Env,
  organisationId: string,
  actorId: string | null,
  change: string,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const credentials = accountCredentials({ ...env, ACCOUNTS_URL: accountsUrl(env) });
  if (!credentials) return;
  try {
    await tellOrganisationBilling(credentials, organisationId, actorId, change, fetcher);
  } catch (error) {
    console.warn('[subscription] organisation audit failed', { error: String(error) });
  }
}

/** A covered team's row: the organisation's subscription, with the team's own members as its pooled seats. */
export function mirrorRow(
  org: SubscriptionRow,
  teamId: string,
  members: number,
  held: SubscriptionRow | null,
  now: number,
): SubscriptionRow {
  return {
    ...org,
    owner: teamScope(teamId),
    tier: 'pro',
    seats: seatsFor(members),
    provider: ORGANISATION_PROVIDER,
    provider_ref: org.owner,
    seats_checked_at: now,
    ended_at: null,
    ended_seen: 0,
    created_at: held?.created_at ?? now,
    updated_at: now,
  };
}

/** Whether a team's row is its own live subscription (it pays itself), not one an organisation keeps. */
export function paysItself(row: SubscriptionRow | null | undefined, now: number): boolean {
  return Boolean(row && row.provider !== ORGANISATION_PROVIDER && isLive(row, now));
}

/** A team that pays itself, now covered: its own subscription ends with what it paid for, so it is never charged
 *  twice, and the organisation takes it on then. Answers whether it is set to end. */
async function endWithItsPeriod(
  env: Env,
  stripe: Stripe,
  row: SubscriptionRow,
  now: number,
): Promise<boolean> {
  if (row.cancel_at_period_end === 1 || row.state === 'cancelling') return true;
  try {
    if (row.provider === STRIPE && stripe && row.provider_ref) {
      const path = `/subscriptions/${encodeURIComponent(row.provider_ref)}`;
      await stripe.call('POST', path, { cancel_at_period_end: true });
      await syncSubscription(
        env.SUBSCRIPTION_DB,
        stripe.config,
        stripe.call,
        row.provider_ref,
        now,
      );
      return true;
    }
    if (row.provider === MOCK) {
      const next = await applyChange(env.SUBSCRIPTION_DB, row.owner, { kind: 'cancel' }, now);
      return typeof next !== 'string';
    }
  } catch (error) {
    console.warn('[subscription] a covered team could not be set to end', { error: String(error) });
  }
  return false;
}

/** Several owners' rows by owner, however many they are. */
export async function rowsOf(
  db: D1Database,
  owners: readonly OwnerScope[],
): Promise<Map<string, SubscriptionRow>> {
  const rows = new Map<string, SubscriptionRow>();
  for (let at = 0; at < owners.length; at += OWNERS_PER_READ) {
    const read = await subscriptionsOf(
      db,
      owners.slice(at, at + OWNERS_PER_READ),
    ).all<SubscriptionRow>();
    for (const row of read.results) rows.set(row.owner, row);
  }
  return rows;
}

export type OrganisationSync = {
  /** The teams it pays for now, the ones waiting on their own subscription to end, and its seats. */
  covered: string[];
  waiting: string[];
  seats: number;
  read: OrganisationBillingRead | null;
};

/** What a state change says in the organisation's audit log. */
function stateChange(before: string | null, after: string | null): string | null {
  if (before === after) return null;
  if (after === 'active' && (before === null || before === 'ended')) return 'subscribed';
  if (after === 'cancelling') return 'cancelled';
  if (after === 'active' && before === 'cancelling') return 'resumed';
  if (after === 'ended') return 'ended';
  return null;
}

/**
 * Keeps an organisation's billing in step with accounts: the rows of the teams it covers written from its own
 * subscription, the rows of teams it no longer covers ended, a team that pays itself set to end with its period, and
 * its seats (people counted once across the teams it covers) set at the provider. `unknown` when accounts can't say:
 * nothing is changed, and the sweep tries again.
 */
export async function syncOrganisation(
  env: Env,
  organisationId: string,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<OrganisationSync | 'unknown'> {
  const db = env.SUBSCRIPTION_DB;
  const owner = organisationScope(organisationId);
  const [held, coverage, noted] = await Promise.all([
    readSubscription(db, owner),
    readCoverage(db, owner),
    db
      .prepare('SELECT last_state FROM organisation_billing WHERE organisation = ?')
      .bind(owner)
      .first<{ last_state: string | null }>(),
  ]);
  const live = held && isLive(held, now) ? held : null;
  const state = held ? stateAt(held, now) : null;
  const touch = db
    .prepare(
      `INSERT INTO organisation_billing (organisation, all_teams, last_state, synced_at, updated_at)
       VALUES (?1, 1, ?2, ?3, ?3)
       ON CONFLICT (organisation) DO UPDATE SET last_state = ?2, synced_at = ?3`,
    )
    .bind(owner, state, now);
  const change = stateChange(noted?.last_state ?? null, state);
  const heard = async () => {
    if (change)
      await tellBilling(
        env,
        organisationId,
        change === 'subscribed' ? (held?.subscribed_by ?? null) : null,
        change,
        fetcher,
      );
  };

  if (!live) {
    await db.batch([
      endMirrorsStatement(db, owner, [], now),
      ...handedToStatements(db, owner, []),
      touch,
    ]);
    await heard();
    return { covered: [], waiting: [], seats: 0, read: null };
  }
  const first = await organisationNow(
    env,
    organisationId,
    coverage.all ? 'all' : coverage.chosen,
    fetcher,
  );
  if (first === 'unknown') return 'unknown';
  if (first === 'not_found') {
    await db.batch([
      endMirrorsStatement(db, owner, [], now),
      ...handedToStatements(db, owner, []),
      touch,
    ]);
    // Its own subscription goes too, once accounts says outright that it was deleted: a 404 alone could be a door that
    // is not there.
    await endGoneOwners(env, [owner], now, fetcher);
    return { covered: [], waiting: [], seats: 0, read: null };
  }
  const chosen = new Set(coverage.chosen);
  const inScope = first.teams.filter((team) => coverage.all || chosen.has(team.id));
  const rows = await rowsOf(
    db,
    inScope.map((team) => teamScope(team.id)),
  );
  const stripe = stripeOf(env, fetcher);
  const waiting: string[] = [];
  const covered: typeof inScope = [];
  for (const team of inScope) {
    const row = rows.get(teamScope(team.id));
    if (paysItself(row, now)) {
      // Never charged twice: it stays on what it paid for, and the organisation counts it from then on.
      await endWithItsPeriod(env, stripe, row!, now);
      waiting.push(team.id);
    } else covered.push(team);
  }
  // Seats are the people of the teams it pays for now, counted once: asked again without the waiting teams.
  let read = first;
  if (waiting.length > 0) {
    const again = await organisationNow(
      env,
      organisationId,
      covered.map((team) => team.id),
      fetcher,
    );
    if (again === 'unknown') return 'unknown';
    if (again !== 'not_found') read = again;
  }
  const seats = seatsFor(read.seats);
  const keep = covered.map((team) => teamScope(team.id));
  await db.batch([
    ...covered.map((team) =>
      writeSubscriptionStatement(
        db,
        mirrorRow(live, team.id, team.members, rows.get(teamScope(team.id)) ?? null, now),
      ),
    ),
    endMirrorsStatement(db, owner, keep, now),
    // The ones it takes on when their own subscription ends: nobody there is asked for a card (payers/notices.ts).
    ...handedToStatements(db, owner, live.state === 'cancelling' ? [] : waiting.map(teamScope)),
    touch,
  ]);
  // One set to end keeps the seats it was paid for: nothing more is billed for it.
  if (seats !== live.seats && live.cancel_at_period_end === 0)
    await setSeats(env, stripe, live, seats, now);
  await heard();
  return { covered: covered.map((team) => team.id), waiting, seats, read };
}

/** The organisation's subscription set to `seats`: at Stripe (which writes the row back), or here for the mock. */
async function setSeats(
  env: Env,
  stripe: Stripe,
  row: SubscriptionRow,
  seats: number,
  now: number,
): Promise<void> {
  try {
    if (row.provider === STRIPE) {
      if (stripe && row.provider_ref)
        await setStripeSeats(
          env.SUBSCRIPTION_DB,
          stripe.config,
          stripe.call,
          row.provider_ref,
          seats,
          now,
        );
      return;
    }
    await env.SUBSCRIPTION_DB.prepare(
      `UPDATE subscriptions SET seats = ?, seats_checked_at = ?, updated_at = ? WHERE owner = ?`,
    )
      .bind(seats, now, now, row.owner)
      .run();
  } catch (error) {
    console.warn('[subscription] organisation seats failed', { error: String(error) });
  }
}

/** Keeps in step the organisations read longest ago (the sweep), a few a run. Answers how many were. */
export async function syncOrganisations(
  env: Env,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<number> {
  const due = await env.SUBSCRIPTION_DB.prepare(
    `SELECT organisation FROM organisation_billing WHERE synced_at <= ? ORDER BY synced_at LIMIT ?`,
  )
    .bind(now - ORGANISATION_SYNC_EVERY_MS, ORGANISATION_SYNCS_PER_SWEEP)
    .all<{ organisation: string }>();
  let synced = 0;
  for (const { organisation } of due.results) {
    const id = organisation.slice(2);
    if ((await syncOrganisation(env, id, now, fetcher)) !== 'unknown') synced++;
  }
  return synced;
}

/** After a provider wrote a payer's row: an organisation's is kept in step at once. Never throws. */
export async function afterPayerChanged(
  env: Env,
  owner: string,
  now: number,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  if (!owner.startsWith('o:')) return;
  try {
    await syncOrganisation(env, owner.slice(2), now, fetcher);
  } catch (error) {
    console.warn('[subscription] organisation sync failed', { error: String(error) });
  }
}
