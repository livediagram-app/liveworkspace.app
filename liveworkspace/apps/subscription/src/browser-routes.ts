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
  TEAM_REQUEST_NOTE_MAX,
  type OwnerScope,
  type OwnerView,
  type PayerScope,
  type PricesResponse,
  type TeamRequestResponse,
} from '@liveworkspace/subscription';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { callerOf, type Caller } from './account';
import { billingProvider, type CheckoutStart } from './billing/provider';
import { PRICES_MAX_AGE_SECONDS } from './config';
import { currencyOf } from './currency';
import type { Env } from './env';
import { badRequest, json, methodNotAllowed, notFound, readObject, refusal } from './http';
import { me, teamView } from './me';
import { safeReturnTo } from './origins';
import { withinBudget } from './rate';
import { isRetiredLimit } from './retired-limits';
import { accountName, canCountMembers, spaceMembers, teamAdminNow, teamMemberNow } from './seats';
import { ownerNamed, ownerOfNamed, ownScopeOf, payerNamed, spaceOfOwner } from './spaces';
import { afterPayerChanged } from './organisations';
import { firstChargeAt, mayAddCard, mayCancel } from './payers/rules';
import { tellAboutCancel } from './payers/notices';
import { noteCancelledBy, payerOf, type PayerRow } from './payers/store';
import { portalRefusal, teamBillingRefusal } from './team-billing';
import { recordTeamRequest } from './team-requests';
import { entitlementAt, tierAt } from './subscriptions/entitlement';
import { isLive, type SubscriptionRow } from './subscriptions/state';
import { dismissEnded, ORGANISATION_PROVIDER, readNamed } from './subscriptions/store';
import { organisationCoverage, organisationMerge, organisationView } from './organisation-routes';
import { organisationNow, readCoverage } from './organisations';

function prices(request: Request, env: Env, url: URL): Response {
  const body: PricesResponse = { prices: priceList(currencyOf(request, env, url)) };
  // The answer follows the visitor's country, which no header names: a browser may keep it, a shared cache never.
  return json(body, { headers: { 'Cache-Control': `private, max-age=${PRICES_MAX_AGE_SECONDS}` } });
}

/** What a caller is to an owner: the person themself or a team's admin runs its billing, a team's other members
 *  ask an admin, and anyone else only collaborates on something of the owner's. */
type Standing = 'billing' | 'member' | 'other';

/** The scope a request names, where that is the caller's own space the one their token says is theirs (`ownScopeOf`). */
const askedBy = <S extends PayerScope>(caller: Caller, scope: S): S | OwnerScope =>
  scope === personScope(caller.userId) ? ownScopeOf(caller) : scope;

/** `named` is the scope asked for, and `owner` the one its rows are under (src/spaces.ts), which says whose rules it
 *  follows: a My Work not converted yet is its owner's alone to pay for, and any other space is its admins'. */
function standingOf(caller: Caller, named: OwnerScope, owner: OwnerScope): Standing {
  const parsed = parseOwnerScope(owner);
  if (parsed?.kind === 'person') {
    if (parsed.id === caller.userId) return 'billing';
    // Someone else's My Work the caller is in: only its owner pays for it.
    const mine = myWorkId(parsed.id);
    return caller.teams.some((claim) => claim.id === mine) ? 'member' : 'other';
  }
  const team = caller.teams.find((claim) => claim.id === parsed?.id);
  // Their own, which only a token from before it was theirs doesn't name. Accounts is asked before anything is paid.
  if (!team) return named === personScope(caller.userId) ? 'billing' : 'other';
  return team.role === 'admin' ? 'billing' : 'member';
}

function actionOf(standing: Standing, paid: boolean): OwnerView['action'] {
  if (standing === 'billing') return paid ? 'manage' : 'upgrade';
  return standing === 'member' ? 'ask_admin' : 'none';
}

async function ownerView(env: Env, url: URL, caller: Caller): Promise<Response> {
  const db = env.SUBSCRIPTION_DB;
  // Answered by the name it was asked for: the page matches on it.
  const owner = ownerNamed(url.searchParams.get('scope'));
  if (!owner) return badRequest();
  const named = askedBy(caller, owner);
  const [under, mine] = await Promise.all([
    ownerOfNamed(db, named),
    ownerOfNamed(db, ownScopeOf(caller)),
  ]);
  const standing = standingOf(caller, named, under);
  const headers = { 'Cache-Control': 'no-store' };
  // Someone outside the owner learns nothing of its subscription, and no row of it is read for them.
  if (standing === 'other') {
    const outside: OwnerView = { owner, tier: null, limits: null, action: 'none' };
    return json(outside, { headers });
  }
  const now = Date.now();
  const entitlement = entitlementAt(owner, (await readNamed(db, named)).row, now);
  const body: OwnerView = {
    owner,
    tier: entitlement.tier,
    limits: entitlement.limits,
    action: actionOf(standing, entitlement.tier !== 'free'),
    ...(under === mine ? { own: true } : {}),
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
  /** The one its rows are under. */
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
  what: 'checkout' | 'portal' | 'cancel',
): Promise<Billing | Response> {
  const body = await readObject(request);
  const asked = payerNamed(body?.owner);
  if (!asked) return badRequest();
  const named = askedBy(caller, asked);
  const { owner, row } = await readNamed(env.SUBSCRIPTION_DB, named);
  // An organisation's admins are accounts' to say, below; a person's and a team's start from the token. A team the
  // token doesn't name may be one its organisation's admin entered: accounts says so below, or refuses it.
  if (isOwnerScope(owner)) {
    const standing = standingOf(caller, named as OwnerScope, owner);
    const unnamedTeam = standing === 'other' && parseOwnerScope(owner)?.kind === 'team';
    // The billing page is the payer's, a member too: who that is, is read below.
    const mayPay = what === 'portal' && standing === 'member' && !owner.startsWith('p:');
    if (standing !== 'billing' && !unnamedTeam && !mayPay) return refusal('not_team_admin');
  }
  // A cancel leaves no page, so there is nowhere to come back to.
  const returnTo = what === 'cancel' ? '' : safeReturnTo(env, body?.returnTo);
  if (returnTo === null) return badRequest();
  if (!(await withinBudget(env, `account:${caller.userId}`))) return refusal('rate_limited');
  const now = Date.now();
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

/** An admin ends what somebody else's card pays for, with the month paid for (subscription.md "What the other admins may
 *  do"). Whoever pays does it in the billing page. */
async function cancel(
  request: Request,
  env: Env,
  _url: URL,
  caller: Caller,
  later?: Later,
): Promise<Response> {
  const asked = await billingRequest(request, env, caller, 'cancel');
  if (asked instanceof Response) return asked;
  const { owner, row, payer, now } = asked;
  if (!row || tierAt(row, now) === 'free') return refusal('not_subscribed');
  if (!mayCancel(row, payer, caller.userId, now)) return refusal('not_payer');
  const provider = billingProvider(env);
  if (!provider || provider.name !== row.provider) return refusal('billing_unavailable');
  const subscription = row.provider_ref!;
  // Before it is asked for, so an answer lost on the way still leaves whoever pays told of it.
  await noteCancelledBy(env.SUBSCRIPTION_DB, subscription, caller.userId, now);
  const done = await provided(() => provider.cancel(row, now));
  if (done !== 'cancelled') return refusal(done);
  console.info('[subscription] cancelled by another admin', { subscription });
  await afterPayerChanged(env, owner, now);
  const telling = tellAboutCancel(env, subscription, now).catch((error: unknown) =>
    console.error('[subscription] telling a payer of a cancel failed', { error: String(error) }),
  );
  if (later) later(telling);
  else await telling;
  return json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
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
  const asked = ownerNamed(body?.owner);
  const limit = isRetiredLimit(body?.limit) ? null : (body?.limit ?? null);
  const note = body?.note ?? null;
  if (!asked) return badRequest();
  if (limit !== null && !isLimitKey(limit)) return badRequest();
  if (note !== null && (typeof note !== 'string' || note.length > TEAM_REQUEST_NOTE_MAX))
    return badRequest();
  if (!(await withinBudget(env, `account:${caller.userId}`))) return refusal('rate_limited');
  const now = Date.now();
  const db = env.SUBSCRIPTION_DB;
  const { owner, row } = await readNamed(db, askedBy(caller, asked));
  const standing = await teamMemberNow(env, spaceOfOwner(owner), caller.userId, now);
  if (standing === 'unknown') return refusal('accounts_unavailable', { 'Retry-After': '5' });
  if (standing === 'not_member') return refusal('not_team_member');
  if (tierAt(row, now) !== 'free') return refusal('already_subscribed');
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
  const asked = ownerNamed((await readObject(request))?.owner);
  if (!asked) return badRequest();
  const named = askedBy(caller, asked);
  const owner = await ownerOfNamed(env.SUBSCRIPTION_DB, named);
  if (!(await withinBudget(env, `account:${caller.userId}`))) return refusal('rate_limited');
  const now = Date.now();
  const team = parseOwnerScope(owner);
  let may = standingOf(caller, named, owner) === 'billing';
  // A team the token doesn't name may be one its organisation's admin entered: shown its ending, theirs to dismiss.
  if (!may && team?.kind === 'team' && !caller.teams.some((claim) => claim.id === team.id)) {
    const admin = await teamAdminNow(env, team.id, caller.userId, now);
    if (admin === 'unknown') return refusal('accounts_unavailable', { 'Retry-After': '5' });
    may = admin === 'admin';
  }
  if (may) await dismissEnded(env.SUBSCRIPTION_DB, owner, now);
  return json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}

/** Keeps work going once the answer is sent. */
type Later = (work: Promise<unknown>) => void;
type SignedIn = (
  request: Request,
  env: Env,
  url: URL,
  caller: Caller,
  later?: Later,
) => Promise<Response>;

const SIGNED_IN: Record<string, { method: 'GET' | 'POST'; run: SignedIn }> = {
  '/me': { method: 'GET', run: me },
  '/team': { method: 'GET', run: teamView },
  '/owner': { method: 'GET', run: (_request, env, url, caller) => ownerView(env, url, caller) },
  '/checkout': { method: 'POST', run: checkout },
  '/portal': { method: 'POST', run: portal },
  '/cancel': { method: 'POST', run: cancel },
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
  later?: Later,
): Promise<Response> {
  if (path === '/prices') {
    return request.method === 'GET' ? prices(request, env, url) : methodNotAllowed('GET');
  }
  const route = Object.hasOwn(SIGNED_IN, path) ? SIGNED_IN[path] : undefined;
  if (!route) return notFound();
  if (request.method !== route.method) return methodNotAllowed(route.method);
  const caller = await callerOf(request, env);
  if (!caller) return refusal('unauthorised');
  return route.run(request, env, url, caller, later);
}
