// The browser routes (subscription.md "The subscription Worker"): the prices anyone may read, and what a signed-in
// person reads and starts with their account's access token: their own subscription, usage and teams, what they may
// know of an item's owner, a checkout and the billing portal. A guest or a signed-out caller is answered 401.

import {
  isLimitKey,
  isOwnerScope,
  organisationIdOf,
  parseOwnerScope,
  personScope,
  priceList,
  PRICES,
  seatsFor,
  teamScope,
  TEAM_REQUEST_NOTE_MAX,
  type MeResponse,
  type OwnerScope,
  type OwnerView,
  type PayerScope,
  type PricesResponse,
  type SubscriptionSummary,
  type TeamRequestResponse,
  type TeamSubscription,
} from '@liveworkspace/subscription';
import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import type { TeamClaim } from '@liveworkspace/auth-client';
import { callerOf, type Caller } from './account';
import { billingProvider, providerName, type CheckoutStart } from './billing/provider';
import { ME_TEAMS_MAX, PRICES_MAX_AGE_SECONDS } from './config';
import { currencyOf } from './currency';
import type { Env } from './env';
import { badRequest, json, methodNotAllowed, notFound, readObject, refusal } from './http';
import { mediaUsage, withMediaUsage } from './media-usage';
import { readOwners } from './meters/usage';
import { safeReturnTo } from './origins';
import { withinBudget } from './rate';
import {
  accountName,
  accountNames,
  canCountMembers,
  enteredTeamNow,
  spaceMembers,
  teamAdminNow,
  teamMemberNow,
  teamsMembers,
} from './seats';
import { ownerNamed, ownerOfSpace, payerNamed, spaceOfOwner } from './spaces';
import { firstChargeAt, mayAddCard, payerShown } from './payers/rules';
import { payerOf, payersOfStatement, type PayerRow } from './payers/store';
import { portalRefusal, teamBillingRefusal } from './team-billing';
import { recordTeamRequest, teamRequestsFrom, teamRequestStatements } from './team-requests';
import { entitlementAt, summaryAt, tierAt } from './subscriptions/entitlement';
import { isLive, type SubscriptionRow } from './subscriptions/state';
import { dismissEnded, ORGANISATION_PROVIDER, readSubscription } from './subscriptions/store';
import { organisationCoverage, organisationMerge, organisationView } from './organisation-routes';
import { organisationNow, readCoverage } from './organisations';

function prices(request: Request, env: Env, url: URL): Response {
  const body: PricesResponse = { prices: priceList(currencyOf(request, env, url)) };
  // The answer follows the visitor's country, which no header names: a browser may keep it, a shared cache never.
  return json(body, { headers: { 'Cache-Control': `private, max-age=${PRICES_MAX_AGE_SECONDS}` } });
}

/**
 * Each space's joined members, the caller's own My Work's too, as `/me` shows them: one call to accounts for every 50
 * of them (two only for someone in 50 besides their own),
 * remembered briefly (`teamsMembers`), so a member who joined a moment ago is counted on the
 * next read. A subscribed team's too: its seats are its row's, and its members beside them say when the seats are
 * catching up (subscription.md "Settings, Subscription"). A team accounts did not answer for is absent.
 */
async function membersOf(
  env: Env,
  spaces: readonly string[],
  now: number,
): Promise<Map<string, number>> {
  return teamsMembers(env, spaces, now);
}

/**
 * A team's subscription as a member who is not one of its admins sees it: the tier, its state, seats, limits and
 * how much is used. What it costs, and when it renews or lapses, are its admins'.
 */
function forMember(summary: SubscriptionSummary): SubscriptionSummary {
  // When the team's paid tier ended is its billing too: a member is told only that it is Free now.
  const { endedAt: _endedAt, ...rest } = summary;
  return { ...rest, currency: null, amount: null, periodEnd: null, graceEnds: null };
}

async function me(request: Request, env: Env, url: URL, caller: Caller): Promise<Response> {
  const now = Date.now();
  const personal = personScope(caller.userId);
  const teams = caller.teams.slice(0, ME_TEAMS_MAX);
  const owners = [personal, ...teams.map((team) => ownerOfSpace(team.id))];
  // Who runs a space's billing: a My Work's owner alone, whatever role someone else has in it.
  const runsBilling = (team: TeamClaim) => team.role === 'admin' && myWorkOwner(team.id) === null;
  const mySpace = spaceOfOwner(personal);
  const [read, held, members] = await Promise.all([
    // Who asked for Pro, and whose card pays, ride in the same batch as the owners' rows.
    readOwners(env.SUBSCRIPTION_DB, owners, now, [
      payersOfStatement(env.SUBSCRIPTION_DB, owners),
      ...teamRequestStatements(
        env.SUBSCRIPTION_DB,
        caller.userId,
        {
          admin: [personal, ...teams.filter(runsBilling).map((team) => ownerOfSpace(team.id))],
          member: teams.filter((team) => !runsBilling(team)).map((team) => ownerOfSpace(team.id)),
        },
        now,
      ),
    ]),
    mediaUsage(env, owners),
    membersOf(env, [mySpace, ...teams.map((team) => team.id)], now),
  ]);
  const [payerRows, ...asks] = read.beside;
  const requests = teamRequestsFrom(asks);
  const payers = new Map(
    ((payerRows?.results ?? []) as PayerRow[]).map((payer) => [payer.subscription, payer]),
  );
  /** Whose card pays for a space's live subscription, when that is known or known not to be. */
  const payerFor = (owner: OwnerScope) => {
    const row = read.subscriptions.get(owner);
    const payer = row?.provider_ref && isLive(row, now) ? payers.get(row.provider_ref) : undefined;
    return row && payer ? { row, payer } : null;
  };
  // Named to a space's admins alone, so nobody else's are asked for.
  const others = teams.filter(runsBilling).flatMap((team) => {
    const account = payerFor(ownerOfSpace(team.id))?.payer.account;
    return account && account !== caller.userId ? [account] : [];
  });
  const names = await accountNames(env, [...new Set(others)]);
  const summary = (owner: OwnerScope, count?: number) =>
    summaryAt(
      owner,
      read.subscriptions.get(owner) ?? null,
      withMediaUsage(read.usage.get(owner) ?? {}, owner, held),
      now,
      count,
    );
  const mine = read.subscriptions.get(personal);
  /** A space's members, for its owner's row. Unknown (no credentials, accounts out of reach): a subscribed space's
   *  seats, so it never says its seats are catching up when nobody knows; else the fewest a space has. */
  const countOf = (spaceId: string, owner: OwnerScope) => {
    const held = read.subscriptions.get(owner);
    return members.get(spaceId) ?? (held && isLive(held, now) ? held.seats : 1);
  };
  const own = countOf(mySpace, personal);
  const ownSummary = summary(personal, own);
  const ownRequests = ownSummary.tier === 'free' ? requests.byTeam.get(personal) : undefined;
  const body: MeResponse = {
    personal: { ...ownSummary, members: own, ...(ownRequests ? { requests: ownRequests } : {}) },
    teams: teams.map((team): TeamSubscription => {
      const owner = ownerOfSpace(team.id);
      const count = countOf(team.id, owner);
      const shown = summary(owner, count);
      // Who asked for Pro is for the admins of a team still on Free; a member is told only that they
      // themself asked today.
      const asked = shown.tier === 'free' ? requests.byTeam.get(owner) : undefined;
      const mine = shown.tier === 'free' ? requests.mine.get(owner) : undefined;
      // A team its organisation pays for says so: its page shows "Pro, paid by <organisation>".
      const row = read.subscriptions.get(owner);
      const paidBy =
        row && row.provider === ORGANISATION_PROVIDER && isLive(row, now)
          ? organisationIdOf(row.provider_ref)
          : null;
      const paying = payerFor(owner);
      const payer = paying
        ? payerShown(
            paying.row,
            paying.payer,
            { account: caller.userId, admin: runsBilling(team) },
            names,
            now,
          )
        : undefined;
      return {
        // Whoever's card pays sees what it pays, an admin or not.
        ...(runsBilling(team) || payer ? shown : forMember(shown)),
        ...(payer ? { payer } : {}),
        teamId: team.id,
        name: team.name,
        role: runsBilling(team) ? 'admin' : 'member',
        members: count,
        ...(asked ? { requests: asked } : {}),
        ...(mine === undefined ? {} : { askedAt: mine }),
        ...(paidBy ? { paidBy } : {}),
      };
    }),
    // A subscriber is shown the currency their subscription was taken in, wherever they are.
    prices: priceList(mine && isLive(mine, now) ? mine.currency : currencyOf(request, env, url)),
    provider: providerName(env),
  };
  return json(body, { headers: { 'Cache-Control': 'no-store' } });
}

/**
 * One team's plan as `/me` shows a team's (subscription.md "A team an organisation's admin enters"): for a team in the
 * caller's token as `/me` has it, else for a team they reach by running its organisation, asked of accounts now, as
 * its admin. Anyone else is told it isn't found, and no row is read for them.
 */
async function teamView(request: Request, env: Env, url: URL, caller: Caller): Promise<Response> {
  const teamId = url.searchParams.get('id') ?? '';
  if (!isOwnerScope(teamScope(teamId))) return badRequest();
  let claim: TeamClaim | undefined = caller.teams.find((team) => team.id === teamId);
  if (!claim) {
    const entered = await enteredTeamNow(env, teamId, caller.userId);
    if (entered === 'unknown') return refusal('accounts_unavailable', { 'Retry-After': '5' });
    if (!entered) return notFound();
    claim = { id: entered.id, name: entered.name, role: 'admin' };
  }
  const answer = await me(request, env, url, { ...caller, teams: [claim] });
  const read = (await answer.json()) as MeResponse;
  const team = read.teams[0];
  return team ? json({ team }, { headers: { 'Cache-Control': 'no-store' } }) : notFound();
}

/** What a caller is to an owner: the person themself or a team's admin runs its billing, a team's other members
 *  ask an admin, and anyone else only collaborates on something of the owner's. */
type Standing = 'billing' | 'member' | 'other';

function standingOf(caller: Caller, owner: OwnerScope): Standing {
  const parsed = parseOwnerScope(owner);
  if (parsed?.kind === 'person') {
    if (parsed.id === caller.userId) return 'billing';
    // Someone else's My Work the caller is in: only its owner pays for it.
    const mine = myWorkId(parsed.id);
    return caller.teams.some((claim) => claim.id === mine) ? 'member' : 'other';
  }
  const team = caller.teams.find((claim) => claim.id === parsed?.id);
  if (!team) return 'other';
  return team.role === 'admin' ? 'billing' : 'member';
}

function actionOf(standing: Standing, paid: boolean): OwnerView['action'] {
  if (standing === 'billing') return paid ? 'manage' : 'upgrade';
  return standing === 'member' ? 'ask_admin' : 'none';
}

async function ownerView(env: Env, url: URL, caller: Caller): Promise<Response> {
  const owner = ownerNamed(url.searchParams.get('scope'));
  if (!owner) return badRequest();
  const standing = standingOf(caller, owner);
  const headers = { 'Cache-Control': 'no-store' };
  // Someone outside the owner learns nothing of its subscription, and no row is read for them.
  if (standing === 'other') {
    const outside: OwnerView = { owner, tier: null, limits: null, action: 'none' };
    return json(outside, { headers });
  }
  const now = Date.now();
  const entitlement = entitlementAt(owner, await readSubscription(env.SUBSCRIPTION_DB, owner), now);
  const body: OwnerView = {
    owner,
    tier: entitlement.tier,
    limits: entitlement.limits,
    action: actionOf(standing, entitlement.tier !== 'free'),
  };
  return json(body, { headers });
}

/** The name a checkout or the portal shows for an owner: the team's, or the person's own name as accounts shows
 *  it, falling back to their email when they have set none or accounts cannot say. */
async function ownerNameOf(env: Env, caller: Caller, owner: PayerScope): Promise<string> {
  const organisation = organisationIdOf(owner);
  if (organisation) {
    const read = await organisationNow(env, organisation, []);
    return typeof read === 'string' ? 'Organisation' : read.organisation.name;
  }
  const parsed = parseOwnerScope(owner);
  if (parsed?.kind === 'team')
    return caller.teams.find((team) => team.id === parsed.id)?.name ?? 'Team';
  return (await accountName(env, caller.userId)) ?? caller.email ?? 'Your account';
}

type Billing = {
  owner: PayerScope;
  returnTo: string;
  row: SubscriptionRow | null;
  payer: PayerRow | null;
  now: number;
};

/** What checkout and the portal both check first, or the refusal: a well-formed owner the caller runs the billing
 *  of, or for the portal pays for (by their token, and for a team by accounts' word this moment), somewhere safe to come back to, and a budget
 *  not yet spent. */
async function billingRequest(
  request: Request,
  env: Env,
  caller: Caller,
  what: 'checkout' | 'portal',
): Promise<Billing | Response> {
  const body = await readObject(request);
  const owner = payerNamed(body?.owner);
  if (!owner) return badRequest();
  // An organisation's admins are accounts' to say, below; a person's and a team's start from the token. A team the
  // token doesn't name may be one its organisation's admin entered: accounts says so below, or refuses it.
  if (isOwnerScope(owner)) {
    const standing = standingOf(caller, owner);
    const unnamedTeam = standing === 'other' && parseOwnerScope(owner)?.kind === 'team';
    // The billing page is the payer's, a member too: who that is, is read below.
    const mayPay = what === 'portal' && standing === 'member' && !owner.startsWith('p:');
    if (standing !== 'billing' && !unnamedTeam && !mayPay) return refusal('not_team_admin');
  }
  const returnTo = safeReturnTo(env, body?.returnTo);
  if (!returnTo) return badRequest();
  if (!(await withinBudget(env, `account:${caller.userId}`))) return refusal('rate_limited');
  const now = Date.now();
  const row = await readSubscription(env.SUBSCRIPTION_DB, owner);
  // A team its organisation pays for has no billing of its own (subscription.md "Organisations"): said before
  // accounts is asked, as nothing would be done whatever it answered.
  if (row && row.provider === ORGANISATION_PROVIDER && isLive(row, now))
    return refusal('paid_by_organisation');
  const payer = await payerOf(env.SUBSCRIPTION_DB, row);
  const unconfirmed =
    what === 'portal' && row && isLive(row, now)
      ? await portalRefusal(env, owner, caller.userId, payer, now)
      : await teamBillingRefusal(env, owner, caller.userId, now);
  if (unconfirmed) return unconfirmed;
  return { owner, returnTo, row, payer, now };
}

async function checkout(request: Request, env: Env, url: URL, caller: Caller): Promise<Response> {
  const asked = await billingRequest(request, env, caller, 'checkout');
  if (asked instanceof Response) return asked;
  const { owner, returnTo, row, payer, now } = asked;
  // On Pro already: only for another card, where the one that paid is not to be charged again.
  const held = row && isLive(row, now) ? row : null;
  if (held && !mayAddCard(held, payer, caller.userId, now)) return refusal('already_subscribed');
  const provider = billingProvider(env);
  if (!provider) return refusal('billing_unavailable');
  const currency = currencyOf(request, env, url);
  const organisation = organisationIdOf(owner);
  const seats = organisation
    ? await organisationSeats(env, organisation)
    : await spaceSeats(env, owner as OwnerScope, now);
  if (seats === null) return refusal('accounts_unavailable', { 'Retry-After': '5' });
  const ownerName = await ownerNameOf(env, caller, owner);
  const unitAmount = PRICES[currency];
  const start: CheckoutStart = {
    owner,
    ownerName,
    spaceName: parseOwnerScope(owner)?.kind === 'person' ? 'My Work' : ownerName,
    seats,
    currency,
    unitAmount,
    returnTo,
    by: caller.userId,
    email: caller.email,
    takesOver: held
      ? { subscription: held.provider_ref!, firstChargeAt: firstChargeAt(held, now) }
      : null,
  };
  const started = await provided(() => provider.startCheckout(start, now));
  return typeof started === 'string' ? refusal(started) : json(started);
}

/** A space's seats as its checkout charges them: its joined members now. Null when accounts, which this Worker can ask,
 *  did not say: nobody is charged for a guess. */
async function spaceSeats(env: Env, owner: OwnerScope, now: number): Promise<number | null> {
  const members = await spaceMembers(env, spaceOfOwner(owner), now);
  if (members === null) return canCountMembers(env) ? null : 1;
  return seatsFor(members);
}

/** An organisation's seats as its checkout charges them: its people counted once across the teams it covers. */
async function organisationSeats(env: Env, organisationId: string): Promise<number | null> {
  const coverage = await readCoverage(env.SUBSCRIPTION_DB, `o:${organisationId}`);
  const read = await organisationNow(env, organisationId, coverage.all ? 'all' : coverage.chosen);
  return typeof read === 'string' ? null : seatsFor(read.seats);
}

/** A provider's call, with a failure it can't recover from (Stripe out of reach or refusing) said as billing being
 *  unavailable for now, and logged, never as a crash. */
async function provided<T>(call: () => Promise<T>): Promise<T | 'billing_unavailable'> {
  try {
    return await call();
  } catch (error) {
    console.error('[subscription] the billing provider failed', { error: String(error) });
    return 'billing_unavailable';
  }
}

async function portal(request: Request, env: Env, _url: URL, caller: Caller): Promise<Response> {
  const asked = await billingRequest(request, env, caller, 'portal');
  if (asked instanceof Response) return asked;
  const { owner, returnTo, row, payer, now } = asked;
  if (tierAt(row, now) === 'free') return refusal('not_subscribed');
  const provider = billingProvider(env);
  if (!provider) return refusal('billing_unavailable');
  const ownerName = await ownerNameOf(env, caller, owner);
  const opened = await provided(() =>
    provider.openPortal(
      { owner, ownerName, returnTo, by: caller.userId, customer: payer?.customer ?? null },
      now,
    ),
  );
  return typeof opened === 'string' ? refusal(opened) : json(opened);
}

/**
 * A space's member asks its admins for Pro (someone else's My Work, its owner) (subscription.md "Ask an Admin"), with the limit that prompted it
 * and a note of their own. The request is kept for the admins to read in Settings: nothing is sent, and the member is
 * told nothing of who the admins are. Only someone
 * accounts says is a joined member of the team at this moment may ask, once a team a day, and never of a team that
 * already subscribes.
 */
async function teamRequest(
  request: Request,
  env: Env,
  _url: URL,
  caller: Caller,
): Promise<Response> {
  const body = await readObject(request);
  const owner = ownerNamed(body?.owner);
  const limit = body?.limit ?? null;
  const note = body?.note ?? null;
  if (!owner) return badRequest();
  if (limit !== null && !isLimitKey(limit)) return badRequest();
  if (note !== null && (typeof note !== 'string' || note.length > TEAM_REQUEST_NOTE_MAX))
    return badRequest();
  if (!(await withinBudget(env, `account:${caller.userId}`))) return refusal('rate_limited');
  const now = Date.now();
  const standing = await teamMemberNow(env, spaceOfOwner(owner), caller.userId, now);
  if (standing === 'unknown') return refusal('accounts_unavailable', { 'Retry-After': '5' });
  if (standing === 'not_member') return refusal('not_team_member');
  const db = env.SUBSCRIPTION_DB;
  if (tierAt(await readSubscription(db, owner), now) !== 'free')
    return refusal('already_subscribed');
  const answer: TeamRequestResponse = await recordTeamRequest(
    db,
    { team: owner, account: caller.userId, name: standing.name, limit, note: note?.trim() || null },
    now,
  );
  return json(answer, { headers: { 'Cache-Control': 'no-store' } });
}

/** The owner has read "You're Back on Free": it is not said again, in this browser or another. For the person
 *  themself or a team's admin; anyone else is answered as if there were nothing to dismiss. */
async function endedDismiss(
  request: Request,
  env: Env,
  _url: URL,
  caller: Caller,
): Promise<Response> {
  const owner = ownerNamed((await readObject(request))?.owner);
  if (!owner) return badRequest();
  if (!(await withinBudget(env, `account:${caller.userId}`))) return refusal('rate_limited');
  const now = Date.now();
  const team = parseOwnerScope(owner);
  let may = standingOf(caller, owner) === 'billing';
  // A team the token doesn't name may be one its organisation's admin entered: shown its ending, theirs to dismiss.
  if (!may && team?.kind === 'team' && !caller.teams.some((claim) => claim.id === team.id)) {
    const admin = await teamAdminNow(env, team.id, caller.userId, now);
    if (admin === 'unknown') return refusal('accounts_unavailable', { 'Retry-After': '5' });
    may = admin === 'admin';
  }
  if (may) await dismissEnded(env.SUBSCRIPTION_DB, owner, now);
  return json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}

type SignedIn = (request: Request, env: Env, url: URL, caller: Caller) => Promise<Response>;

const SIGNED_IN: Record<string, { method: 'GET' | 'POST'; run: SignedIn }> = {
  '/me': { method: 'GET', run: me },
  '/team': { method: 'GET', run: teamView },
  '/owner': { method: 'GET', run: (_request, env, url, caller) => ownerView(env, url, caller) },
  '/checkout': { method: 'POST', run: checkout },
  '/portal': { method: 'POST', run: portal },
  '/team-request': { method: 'POST', run: teamRequest },
  '/ended/dismiss': { method: 'POST', run: endedDismiss },
  // An organisation's billing (subscription.md "Organisations").
  '/organisation': {
    method: 'GET',
    run: (request, env, url, caller) => organisationView(request, env, url, caller),
  },
  '/organisation/coverage': { method: 'POST', run: organisationCoverage },
  '/organisation/merge': { method: 'POST', run: organisationMerge },
};

export async function handleBrowser(
  request: Request,
  env: Env,
  url: URL,
  path: string,
): Promise<Response> {
  if (path === '/prices') {
    return request.method === 'GET' ? prices(request, env, url) : methodNotAllowed('GET');
  }
  const route = Object.hasOwn(SIGNED_IN, path) ? SIGNED_IN[path] : undefined;
  if (!route) return notFound();
  if (request.method !== route.method) return methodNotAllowed(route.method);
  const caller = await callerOf(request, env);
  if (!caller) return refusal('unauthorised');
  return route.run(request, env, url, caller);
}
