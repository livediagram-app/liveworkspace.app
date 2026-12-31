// An organisation's billing, for its admins (subscription.md "Organisations"): `GET /organisation?id=`,
// `POST /organisation/coverage` and `POST /organisation/merge`. Every route asks accounts who its admins are this
// moment, and refuses when accounts can't say.

import {
  organisationScope,
  PRICES,
  seatsFor,
  teamScope,
  type OrganisationBilling,
  type OwnerScope,
} from '@liveworkspace/subscription';
import type { OrganisationBillingRead } from '@liveworkspace/auth-client';
import type { Caller } from './account';
import { STRIPE, stripeConfig } from './billing/stripe/config';
import { stripeApi } from './billing/stripe/api';
import { currencyOf } from './currency';
import type { Env } from './env';
import { badRequest, json, readObject, refusal } from './http';
import {
  organisationNow,
  paysItself,
  readCoverage,
  rowsOf,
  syncOrganisation,
  tellBilling,
  type Coverage,
} from './organisations';
import { withinBudget } from './rate';
import { payerShown } from './payers/rules';
import { payerOf } from './payers/store';
import { accountNames } from './seats';
import { isLive, liveUntil, stateAt } from './subscriptions/state';
import { readSubscription } from './subscriptions/store';

const ID = /^[A-Za-z0-9_-]{1,128}$/;
/** How long after two organisations' billing is joined its payer is left unasked about: accounts joins them next. */
const MERGE_SETTLES_MS = 10 * 60 * 1000;
const NO_STORE = { headers: { 'Cache-Control': 'no-store' } };

type Admitted = { read: OrganisationBillingRead; coverage: Coverage };

/** The organisation as accounts has it now, for one of its admins; or the refusal. */
async function admitted(
  env: Env,
  caller: Caller,
  organisationId: unknown,
): Promise<Admitted | Response> {
  if (typeof organisationId !== 'string' || !ID.test(organisationId)) return badRequest();
  const coverage = await readCoverage(env.SUBSCRIPTION_DB, organisationScope(organisationId));
  const read = await organisationNow(env, organisationId, coverage.all ? 'all' : coverage.chosen);
  if (read === 'unknown') return refusal('accounts_unavailable', { 'Retry-After': '5' });
  if (read === 'not_found') return refusal('not_found');
  if (!read.admins.includes(caller.userId)) return refusal('not_organisation_admin');
  return { read, coverage };
}

/** The Billing tab: its subscription, which teams it pays for, and the seats and cost per team and in all. */
export async function organisationView(
  request: Request,
  env: Env,
  url: URL,
  caller: Caller,
  given?: Admitted,
): Promise<Response> {
  const asked = given ?? (await admitted(env, caller, url.searchParams.get('id')));
  if (asked instanceof Response) return asked;
  const { read, coverage } = asked;
  const now = Date.now();
  const owner = organisationScope(read.organisation.id);
  const db = env.SUBSCRIPTION_DB;
  const owners: OwnerScope[] = read.teams.map((team) => teamScope(team.id));
  const [row, rows] = await Promise.all([readSubscription(db, owner), rowsOf(db, owners)]);
  const live = row && isLive(row, now) ? row : null;
  const payer = await payerOf(db, live);
  const names =
    payer?.account && payer.account !== caller.userId
      ? await accountNames(env, [payer.account])
      : new Map<string, string>();
  const shown = live
    ? payerShown(live, payer, { account: caller.userId, admin: true }, names, now)
    : undefined;
  const currency = live ? live.currency : currencyOf(request, env, url);
  const unitAmount = live ? live.unit_amount : PRICES[currency];
  const chosen = new Set(coverage.chosen);
  const seats = live ? live.seats : seatsFor(read.seats);
  const body: OrganisationBilling = {
    owner,
    organisationId: read.organisation.id,
    name: read.organisation.name,
    allTeams: coverage.all,
    tier: live ? 'pro' : 'free',
    state: row ? stateAt(row, now) : null,
    currency,
    unitAmount,
    seats,
    amount: seats * unitAmount,
    // Set to end, the day Pro does, as a space's own summary has it.
    periodEnd: live
      ? stateAt(live, now) === 'cancelling'
        ? liveUntil(live)
        : live.period_end
      : null,
    ...(shown ? { payer: shown } : {}),
    teams: read.teams.map((team) => {
      const included = coverage.all || chosen.has(team.id);
      return {
        teamId: team.id,
        name: team.name,
        members: team.members,
        seats: included ? team.seats : 0,
        chosen: included,
        // Pro only while the organisation's subscription is live, as its team rows are (organisations.ts): the
        // choice alone, All teams by default, is never Pro (Work Tracker 1754).
        covered: included && live !== null,
        paysItself: paysItself(rows.get(teamScope(team.id)), now),
      };
    }),
  };
  return json(body, NO_STORE);
}

/** All teams or Chosen teams, or one team's switch. Turning one team off under All teams moves to Chosen teams with
 *  every other team kept on, so nothing else loses Pro. */
export async function organisationCoverage(
  request: Request,
  env: Env,
  url: URL,
  caller: Caller,
): Promise<Response> {
  const body = await readObject(request);
  if (!(await withinBudget(env, `account:${caller.userId}`))) return refusal('rate_limited');
  const asked = await admitted(env, caller, body?.organisation);
  if (asked instanceof Response) return asked;
  const { read } = asked;
  const all = body?.all;
  const team = body?.team;
  const on = body?.on;
  const teamIds = read.teams.map((t) => t.id);
  let next: Coverage;
  let change: string;
  if (typeof all === 'boolean' && team === undefined) {
    // Chosen teams starts with every team on: a team loses Pro only when its switch is turned off.
    next = { all, chosen: all ? [] : asked.coverage.all ? teamIds : asked.coverage.chosen };
    change = all ? 'all_teams' : 'chosen_teams';
  } else if (typeof team === 'string' && typeof on === 'boolean' && all === undefined) {
    if (!teamIds.includes(team)) return refusal('not_found');
    const current = asked.coverage.all ? teamIds : asked.coverage.chosen;
    const chosen = on ? [...new Set([...current, team])] : current.filter((id) => id !== team);
    // Already on under All teams: nothing changes. Every team on again under Chosen teams stays Chosen teams: a
    // team made later is not covered until switched on.
    next = asked.coverage.all && on ? { all: true, chosen: [] } : { all: false, chosen };
    change = on ? 'team_on' : 'team_off';
  } else return badRequest();
  const db = env.SUBSCRIPTION_DB;
  const owner = organisationScope(read.organisation.id);
  const now = Date.now();
  await db.batch([
    db
      .prepare(
        `INSERT INTO organisation_billing (organisation, all_teams, updated_at) VALUES (?1, ?2, ?3)
         ON CONFLICT (organisation) DO UPDATE SET all_teams = ?2, updated_at = ?3`,
      )
      .bind(owner, next.all ? 1 : 0, now),
    db.prepare('DELETE FROM organisation_teams WHERE organisation = ?').bind(owner),
    ...next.chosen.map((id) =>
      db
        .prepare(
          'INSERT OR IGNORE INTO organisation_teams (organisation, team, created_at) VALUES (?, ?, ?)',
        )
        .bind(owner, teamScope(id), now),
    ),
  ]);
  await syncOrganisation(env, read.organisation.id, now);
  await tellBilling(env, read.organisation.id, caller.userId, change);
  const fresh = await admitted(env, caller, read.organisation.id);
  if (fresh instanceof Response) return fresh;
  return organisationView(request, env, url, caller, fresh);
}

/**
 * One organisation merged into another: the absorbed one's billing becomes the receiving one's when only it pays.
 * Called by an admin of both before accounts merges them; `check` says only whether it may be done. Refused while both
 * pay (`both_subscribed`), so nobody pays twice.
 */
export async function organisationMerge(
  request: Request,
  env: Env,
  _url: URL,
  caller: Caller,
): Promise<Response> {
  const body = await readObject(request);
  if (!(await withinBudget(env, `account:${caller.userId}`))) return refusal('rate_limited');
  if (body?.from === body?.into) return badRequest();
  const [from, into] = await Promise.all([
    admitted(env, caller, body?.from),
    admitted(env, caller, body?.into),
  ]);
  if (from instanceof Response) return from;
  if (into instanceof Response) return into;
  const db = env.SUBSCRIPTION_DB;
  const now = Date.now();
  const fromOwner = organisationScope(from.read.organisation.id);
  const intoOwner = organisationScope(into.read.organisation.id);
  const [fromRow, intoRow] = await Promise.all([
    readSubscription(db, fromOwner),
    readSubscription(db, intoOwner),
  ]);
  const fromLive = fromRow !== null && isLive(fromRow, now);
  const intoLive = intoRow !== null && isLive(intoRow, now);
  // One subscription named on both is a move Stripe heard of that did not finish here, not two: it is finished.
  const moved =
    fromRow !== null && fromRow.provider === STRIPE && intoRow?.provider === STRIPE
      ? fromRow.provider_ref !== null && fromRow.provider_ref === intoRow.provider_ref
      : false;
  if (fromLive && intoLive && !moved) return refusal('both_subscribed');
  if (body?.check === true) return json({ ok: true, moves: fromLive }, NO_STORE);
  if (fromLive && fromRow) {
    // At Stripe first, so its next word on the subscription names the organisation it is now.
    const config = env.BILLING_PROVIDER?.trim().toLowerCase() === STRIPE ? stripeConfig(env) : null;
    if (fromRow.provider === STRIPE && config && fromRow.provider_ref) {
      const call = stripeApi(config.secretKey);
      await call('POST', `/subscriptions/${encodeURIComponent(fromRow.provider_ref)}`, {
        metadata: { owner: intoOwner },
      });
    }
    await db.batch([
      db.prepare('DELETE FROM subscriptions WHERE owner = ?').bind(intoOwner),
      db
        .prepare('UPDATE subscriptions SET owner = ?, updated_at = ? WHERE owner = ?')
        .bind(intoOwner, now, fromOwner),
      db
        .prepare(
          `UPDATE subscriptions SET provider_ref = ? WHERE provider = 'organisation' AND provider_ref = ?`,
        )
        .bind(intoOwner, fromOwner),
      // Whose card it is comes too. Accounts makes them an admin of the receiving one as it merges the two, right after
      // this, so they are not asked about until it has.
      db
        .prepare(
          `UPDATE subscription_payers SET owner = ?1, checked_at = ?2
           WHERE owner = ?3 AND subscription = ?4`,
        )
        .bind(intoOwner, now + MERGE_SETTLES_MS, fromOwner, fromRow.provider_ref),
      db.prepare('DELETE FROM stripe_customers WHERE owner = ?').bind(intoOwner),
      db
        .prepare('UPDATE stripe_customers SET owner = ? WHERE owner = ?')
        .bind(intoOwner, fromOwner),
      // The absorbed one's choice of teams comes with it, and its teams with it (accounts moves them).
      db.prepare('DELETE FROM organisation_billing WHERE organisation = ?').bind(intoOwner),
      db.prepare('DELETE FROM organisation_teams WHERE organisation = ?').bind(intoOwner),
      db
        .prepare('UPDATE organisation_billing SET organisation = ? WHERE organisation = ?')
        .bind(intoOwner, fromOwner),
      db
        .prepare('UPDATE organisation_teams SET organisation = ? WHERE organisation = ?')
        .bind(intoOwner, fromOwner),
    ]);
    await tellBilling(env, into.read.organisation.id, caller.userId, 'merged');
  } else {
    await db.batch([
      db.prepare('DELETE FROM organisation_billing WHERE organisation = ?').bind(fromOwner),
      db.prepare('DELETE FROM organisation_teams WHERE organisation = ?').bind(fromOwner),
    ]);
  }
  return json({ ok: true, moves: fromLive }, NO_STORE);
}
