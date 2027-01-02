// The mock provider's pages talk to these (`/api/subscription/mock/*`, subscription.md "Billing"). No account is
// asked for: whoever holds a session's id holds the session, as with a hosted checkout's link. They exist only with
// the mock provider, which never exists in production (`isMock`), and each network has a budget.

import {
  MOCK_CHECKOUT_ACTIONS,
  MOCK_PORTAL_ACTIONS,
  anchorDayOf,
  organisationIdOf,
  parseOwnerScope,
  type MockCheckout,
  type OwnerScope,
  type MockCheckoutAction,
  type MockPortal,
  type MockPortalAction,
  type RedirectResponse,
} from '@liveworkspace/subscription';
import type { Env } from '../env';
import { cancelUrl } from './cancel-url';
import { badRequest, json, methodNotAllowed, notFound, readObject, refusal } from '../http';
import { readOwners } from '../meters/usage';
import { networkKey, withinBudget } from '../rate';
import { spaceMembers } from '../seats';
import { spaceOfOwner } from '../spaces';
import { afterPayerChanged } from '../organisations';
import { payersMayHaveLeft } from '../payers/leaving';
import { firstChargeAt, mayAddCard } from '../payers/rules';
import { notePayerStatement, payerOf, replacedStatement } from '../payers/store';
import { portalRefusal, teamBillingRefusal } from '../team-billing';
import { clearTeamRequests } from '../team-requests';
import { summaryAt } from '../subscriptions/entitlement';
import {
  isLive,
  subscribed,
  type SubscriptionChange,
  type SubscriptionRow,
} from '../subscriptions/state';
import { applyChange, readSubscription, writeSubscriptionStatement } from '../subscriptions/store';
import {
  endMockCheckout,
  isSessionId,
  MOCK,
  readMockCheckout,
  readMockPortal,
  type MockCheckoutRow,
  type MockPortalRow,
} from './mock';
import { isMock } from './provider';

function checkoutView(row: MockCheckoutRow, startsAt: number | null): MockCheckout {
  return {
    id: row.id,
    owner: row.owner,
    ownerName: row.owner_name,
    tier: 'pro',
    seats: row.seats,
    currency: row.currency,
    unitAmount: row.unit_amount,
    amount: row.unit_amount * row.seats,
    startsAt,
    returnTo: row.return_to,
  };
}

async function actOnCheckout(
  request: Request,
  env: Env,
  session: MockCheckoutRow,
  now: number,
): Promise<Response> {
  const action = (await readObject(request))?.action;
  if (!MOCK_CHECKOUT_ACTIONS.some((known) => known === action)) return badRequest();
  const db = env.SUBSCRIPTION_DB;
  const back: RedirectResponse = { url: session.return_to };
  if ((action as MockCheckoutAction) === 'cancel') {
    await endMockCheckout(db, session.id).run();
    // Back without the paid marker, as Stripe's cancel_url is: no "subscribed" notice for nothing bought.
    return json({ url: cancelUrl(session.return_to) } satisfies RedirectResponse);
  }
  const held = await readSubscription(db, session.owner);
  const took = held && isLive(held, now) ? held : null;
  // Someone's card pays already, or has since this was opened: said of a link closed as theirs was opened too, which is why
  // it closed.
  const payer = await payerOf(db, took);
  const paid =
    took &&
    ((payer?.account && payer.created_at >= session.created_at) ||
      !mayAddCard(took, payer, session.created_by, now));
  if (session.expires_at <= now) return paid ? refusal('already_subscribed') : notFound();
  // The link was made by an admin of the team then: paying needs them to be one still.
  const demoted = await teamBillingRefusal(env, session.owner, session.created_by, now);
  if (demoted) return demoted;
  if (paid) return refusal('already_subscribed');
  // Taking over from someone's paid month: this one's first renewal is the day that ends, and nothing is paid till then.
  const starts = took ? firstChargeAt(took, now) : null;
  const row: SubscriptionRow = {
    ...subscribed(
      {
        owner: session.owner,
        tier: 'pro',
        seats: session.seats,
        currency: session.currency,
        unitAmount: session.unit_amount,
        provider: MOCK,
        providerRef: session.id,
        subscribedBy: session.created_by,
      },
      now,
    ),
    // An owner that subscribed before keeps the day it first did.
    created_at: held?.created_at ?? now,
    ...(starts === null ? {} : { period_end: starts, anchor_day: anchorDayOf(starts) }),
  };
  const by = { subscription: session.id, provider: MOCK };
  // Paid and the link spent together, or neither.
  // A team that subscribes has answered whoever asked for it.
  // Only onto the row as it was read, so two admins at once make one subscription.
  const [written] = await db.batch([
    writeSubscriptionStatement(db, row, held),
    notePayerStatement(
      db,
      {
        ...by,
        owner: session.owner,
        account: session.created_by,
        customer: null,
        since: session.created_at,
        told: true,
      },
      now,
    ),
    ...(took ? [replacedStatement(db, took, by, now, true)] : []),
    endMockCheckout(db, session.id),
    clearTeamRequests(db, session.owner),
  ]);
  if (written?.meta.changes !== 1) return refusal('already_subscribed');
  // An organisation's teams are Pro from this moment (organisations.ts).
  await afterPayerChanged(env, session.owner, now);
  // Whoever paid may have left while it was open.
  await payersMayHaveLeft(env, [session.owner], now);
  return json(back);
}

async function portalView(
  env: Env,
  session: MockPortalRow,
  now: number,
  known?: SubscriptionRow,
): Promise<MockPortal> {
  const db = env.SUBSCRIPTION_DB;
  const read = await readOwners(db, [session.owner as OwnerScope], now);
  const row = known ?? read.subscriptions.get(session.owner as OwnerScope) ?? null;
  const owner = parseOwnerScope(session.owner);
  const counted = owner
    ? await spaceMembers(env, spaceOfOwner(session.owner as OwnerScope), now)
    : null;
  // An organisation's seats are its people across its covered teams, kept in step by its sync (organisations.ts).
  const organisation = organisationIdOf(session.owner) !== null;
  const members = organisation ? (row?.seats ?? null) : (counted ?? row?.seats ?? null);
  return {
    id: session.id,
    ownerName: session.owner_name,
    subscription: summaryAt(
      session.owner as OwnerScope,
      row,
      read.usage.get(session.owner as OwnerScope) ?? {},
      now,
      members ?? undefined,
    ),
    members,
    returnTo: session.return_to,
  };
}

/** What each of the portal's buttons reports. `set_seats` carries the seats. */
function changeOf(action: MockPortalAction, seats: unknown): SubscriptionChange | null {
  switch (action) {
    case 'cancel':
      return { kind: 'cancel' };
    case 'resume':
      return { kind: 'resume' };
    case 'fail_payment':
      return { kind: 'payment_failed' };
    case 'recover_payment':
      return { kind: 'payment_recovered' };
    case 'end_grace':
      return { kind: 'grace_ended' };
    case 'end_period':
      return { kind: 'period_ended' };
    case 'renew':
      return { kind: 'renewed' };
    case 'set_seats':
      return typeof seats === 'number' ? { kind: 'seats', seats } : null;
  }
}

async function actOnPortal(
  request: Request,
  env: Env,
  session: MockPortalRow,
  now: number,
): Promise<Response> {
  const body = await readObject(request);
  const action = MOCK_PORTAL_ACTIONS.find((known) => known === body?.action);
  const change = action ? changeOf(action, body?.seats) : null;
  if (!change) return badRequest();
  // A portal link outlives a place in the space: each change asks accounts whether whoever opened it still may.
  const held = await readSubscription(env.SUBSCRIPTION_DB, session.owner);
  const payer = await payerOf(env.SUBSCRIPTION_DB, held);
  const demoted = await portalRefusal(env, session.owner, session.created_by, payer, now);
  if (demoted) return demoted;
  const next = await applyChange(env.SUBSCRIPTION_DB, session.owner, change, now);
  if (typeof next === 'string') return refusal(next);
  await afterPayerChanged(env, session.owner, now);
  return json(await portalView(env, session, now, next));
}

export async function handleMock(request: Request, env: Env, path: string): Promise<Response> {
  if (!isMock(env)) return notFound();
  const [kind, id, ...rest] = path.split('/').filter(Boolean);
  if ((kind !== 'checkout' && kind !== 'portal') || !id || rest.length > 0) return notFound();
  if (request.method !== 'GET' && request.method !== 'POST') return methodNotAllowed('GET, POST');
  if (!(await withinBudget(env, networkKey(request)))) return refusal('rate_limited');
  if (!isSessionId(id)) return notFound();
  const now = Date.now();
  const db = env.SUBSCRIPTION_DB;
  if (kind === 'checkout') {
    const session = await readMockCheckout(db, id);
    if (!session) return notFound();
    if (request.method === 'POST') return actOnCheckout(request, env, session, now);
    if (session.expires_at <= now) return notFound();
    const held = await readSubscription(db, session.owner);
    return json(checkoutView(session, held && isLive(held, now) ? firstChargeAt(held, now) : null));
  }
  const session = await readMockPortal(db, id, now);
  if (!session) return notFound();
  return request.method === 'GET'
    ? json(await portalView(env, session, now))
    : actOnPortal(request, env, session, now);
}
