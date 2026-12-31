// A person's own subscription, usage and spaces (`GET /me`), and one space's (`GET /team`), as Settings shows them
// (subscription.md "What people see").

import {
  isOwnerScope,
  organisationIdOf,
  priceList,
  teamScope,
  type MeResponse,
  type OwnerScope,
  type PersonalSubscription,
  type SubscriptionSummary,
  type TeamSubscription,
} from '@liveworkspace/subscription';
import { ownSpaceIdOf } from '@liveworkspace/api-schema/own-space';
import type { TeamClaim } from '@liveworkspace/auth-client';
import type { Caller } from './account';
import { providerName } from './billing/provider';
import { ME_TEAMS_MAX } from './config';
import { currencyOf } from './currency';
import type { Env } from './env';
import { badRequest, json, notFound, refusal } from './http';
import { mediaUsage, withMediaUsage } from './media-usage';
import { readOwners } from './meters/usage';
import { payerShown } from './payers/rules';
import { payersOfStatement, type PayerRow } from './payers/store';
import { accountNames, enteredTeamNow, teamsMembers } from './seats';
import { ownerNamed, ownScopeOf, spaceOfOwner } from './spaces';
import { summaryAt } from './subscriptions/entitlement';
import { isLive } from './subscriptions/state';
import { ORGANISATION_PROVIDER } from './subscriptions/store';
import { teamRequestsFrom, teamRequestStatements } from './team-requests';

const NO_STORE = { headers: { 'Cache-Control': 'no-store' } };

/**
 * A team's subscription as a member who is not one of its admins sees it: the tier, its state, seats, limits and
 * how much is used. What it costs, and when it renews or lapses, are its admins'.
 */
function forMember(summary: SubscriptionSummary): SubscriptionSummary {
  // When the team's paid tier ended is its billing too: a member is told only that it is Free now.
  const { endedAt: _endedAt, ...rest } = summary;
  return { ...rest, currency: null, amount: null, periodEnd: null, graceEnds: null };
}

type Spaces = {
  personal: PersonalSubscription;
  /** The id of the person's own space. */
  own: string;
  /** A claim's space as the person sees it. */
  view: (claim: TeamClaim) => TeamSubscription;
  currency: ReturnType<typeof currencyOf>;
};

/** The person's own space and the ones `claims` name, all from one read of each service. */
async function readSpaces(
  request: Request,
  env: Env,
  url: URL,
  caller: Caller,
  claims: readonly TeamClaim[],
): Promise<Spaces> {
  const now = Date.now();
  const db = env.SUBSCRIPTION_DB;
  const personal = ownScopeOf(caller);
  const scopes = claims.map((claim) => teamScope(claim.id));
  const asked = [personal, ...scopes];
  const [read, held, members] = await Promise.all([
    // Who asked for Pro, and whose card pays, ride in the same batch as the owners' rows.
    readOwners(db, asked, now, [
      payersOfStatement(db, asked),
      // Which of the two a space needs is read below, once it is known whether it is a My Work.
      ...teamRequestStatements(db, caller.userId, { admin: asked, member: asked }, now),
    ]),
    mediaUsage(env, asked),
    // The own space's too: one call to accounts for every 50 of them, remembered briefly, so a member who joined a moment
    // ago is counted on the next read. A subscribed space's as well: its seats are its row's, and its members beside them
    // say when the seats are catching up (subscription.md "Settings, Subscription").
    teamsMembers(
      env,
      [ownSpaceIdOf(caller.userId, caller.teams), ...claims.map((claim) => claim.id)],
      now,
    ),
  ]);
  const under = (scope: OwnerScope) => read.under.get(scope) ?? scope;
  // A My Work not converted yet is its owner's alone to pay for, whatever role someone else has in it.
  const runsBilling = (claim: TeamClaim) =>
    claim.role === 'admin' && !under(teamScope(claim.id)).startsWith('p:');
  const [payerRows, ...asks] = read.beside;
  const requests = teamRequestsFrom(asks);
  const payers = new Map(
    ((payerRows?.results ?? []) as PayerRow[]).map((payer) => [payer.subscription, payer]),
  );
  /** Whose card pays for a space's live subscription, when that is known or known not to be. */
  const payerFor = (scope: OwnerScope) => {
    const row = read.subscriptions.get(scope);
    const payer = row?.provider_ref && isLive(row, now) ? payers.get(row.provider_ref) : undefined;
    return row && payer ? { row, payer } : null;
  };
  /** Somebody else's card on the person's My Work: it was put back with it (own-spaces/put-back.ts). */
  const myWorkPayer = () => {
    const paying = mine.startsWith('p:') ? payerFor(personal) : null;
    return paying?.payer.account && paying.payer.account !== caller.userId ? paying : null;
  };

  /** A space's members. Unknown (no credentials, accounts out of reach): a subscribed space's seats, so it never says its
   *  seats are catching up when nobody knows; else the fewest a space has. */
  const countOf = (spaceId: string, scope: OwnerScope) => {
    const row = read.subscriptions.get(scope);
    return members.get(spaceId) ?? (row && isLive(row, now) ? row.seats : 1);
  };
  const summary = (scope: OwnerScope, count: number) =>
    summaryAt(
      scope,
      read.subscriptions.get(scope) ?? null,
      withMediaUsage(read.usage.get(scope) ?? {}, scope, held),
      now,
      count,
    );

  const mine = under(personal);
  const own = spaceOfOwner(mine);
  // Only a token from before it was theirs doesn't name it: whoever has a space of their own runs it from the start.
  const ownClaim = caller.teams.find((claim) => claim.id === own) ?? {
    id: own,
    name: 'My Space',
    role: 'admin' as const,
  };

  // Named to a space's admins alone, so nobody else's are asked for.
  const others = [ownClaim, ...claims].flatMap((claim) => {
    const scope = claim === ownClaim ? personal : teamScope(claim.id);
    const paying = runsBilling(claim) ? payerFor(scope) : claim === ownClaim ? myWorkPayer() : null;
    const account = paying?.payer.account;
    return account && account !== caller.userId ? [account] : [];
  });
  const names = await accountNames(env, [...new Set(others)]);

  /** `scope` is the one the space was asked for by. */
  const seen = (claim: TeamClaim, scope: OwnerScope): TeamSubscription => {
    const runs = runsBilling(claim);
    const count = countOf(claim.id, scope);
    const shown = summary(scope, count);
    // Who asked for Pro is for the admins of a team still on Free; a member is told only that they
    // themself asked today.
    const free = shown.tier === 'free';
    const asked = free && runs ? requests.byTeam.get(under(scope)) : undefined;
    const askedAt = free && !runs ? requests.mine.get(under(scope)) : undefined;
    // A team its organisation pays for says so: its page shows "Pro, paid by <organisation>".
    const row = read.subscriptions.get(scope);
    const paidBy =
      row && row.provider === ORGANISATION_PROVIDER && isLive(row, now)
        ? organisationIdOf(row.provider_ref)
        : null;
    const paying = payerFor(scope);
    const payer = paying
      ? payerShown(paying.row, paying.payer, { account: caller.userId, admin: runs }, names, now)
      : undefined;
    return {
      // Whoever's card pays sees what it pays, an admin or not.
      ...(runs || payer ? shown : forMember(shown)),
      ...(payer ? { payer } : {}),
      // As an item in it names it.
      owner: teamScope(claim.id),
      teamId: claim.id,
      name: claim.name,
      role: runs ? 'admin' : 'member',
      members: count,
      ...(asked ? { requests: asked } : {}),
      ...(askedAt === undefined ? {} : { askedAt }),
      ...(paidBy ? { paidBy } : {}),
    };
  };

  const myWork = (): PersonalSubscription => {
    const count = countOf(own, personal);
    const shown = summary(personal, count);
    const asked = shown.tier === 'free' ? requests.byTeam.get(mine) : undefined;
    const paying = myWorkPayer();
    const reader = { account: caller.userId, admin: true };
    const payer = paying ? payerShown(paying.row, paying.payer, reader, names, now) : undefined;
    return {
      ...shown,
      ...(payer ? { payer } : {}),
      owner: teamScope(own),
      members: count,
      ...(asked ? { requests: asked } : {}),
    };
  };
  const converted = (): PersonalSubscription => {
    const { teamId: _teamId, paidBy: _paidBy, ...rest } = seen(ownClaim, personal);
    return rest;
  };
  const mineRow = read.subscriptions.get(personal);
  return {
    personal: mine.startsWith('p:') ? myWork() : converted(),
    own,
    view: (claim) => seen(claim, teamScope(claim.id)),
    // A subscriber is shown the currency their subscription was taken in, wherever they are.
    currency: mineRow && isLive(mineRow, now) ? mineRow.currency : currencyOf(request, env, url),
  };
}

export async function me(request: Request, env: Env, url: URL, caller: Caller): Promise<Response> {
  const claims = caller.teams.filter((claim) => !claim.own).slice(0, ME_TEAMS_MAX);
  const spaces = await readSpaces(request, env, url, caller, claims);
  const body: MeResponse = {
    personal: spaces.personal,
    // The person's own is `personal`, never here as well, whether or not their token says which it is.
    teams: claims.filter((claim) => claim.id !== spaces.own).map(spaces.view),
    prices: priceList(spaces.currency),
    provider: providerName(env),
  };
  return json(body, NO_STORE);
}

/**
 * One team's plan as `/me` shows a team's (subscription.md "A team an organisation's admin enters"): for a team in the
 * caller's token as `/me` has it, else for a team they reach by running its organisation, asked of accounts now, as
 * its admin. Anyone else is told it isn't found, and no row is read for them.
 */
export async function teamView(
  request: Request,
  env: Env,
  url: URL,
  caller: Caller,
): Promise<Response> {
  const teamId = url.searchParams.get('id') ?? '';
  if (!isOwnerScope(teamScope(teamId)) || !ownerNamed(teamScope(teamId))) return badRequest();
  let claim: TeamClaim | undefined = caller.teams.find((team) => team.id === teamId);
  if (!claim) {
    const entered = await enteredTeamNow(env, teamId, caller.userId);
    if (entered === 'unknown') return refusal('accounts_unavailable', { 'Retry-After': '5' });
    if (!entered) return notFound();
    claim = { id: entered.id, name: entered.name, role: 'admin' };
  }
  const { view } = await readSpaces(request, env, url, caller, [claim]);
  return json({ team: view(claim) }, NO_STORE);
}
