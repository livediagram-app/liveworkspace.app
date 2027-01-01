// The internal routes (`/api/subscription/internal/*`, subscription.md "The subscription Worker"): what only an
// app's own Worker may ask. Each request names its app (X-Subscription-App) and carries that app's key as a bearer
// token. A browser can never call these: there is no CORS here, and no key in any page.

import { matchesServiceKey } from '@liveworkspace/api-kit/service-keys';
import {
  GAUGE_KEY_MAX,
  isGauge,
  isSpendMeter,
  isSubscriptionApp,
  organisationIdOf,
  organisationScope,
  SPEND_AMOUNT_MAX,
  SUBSCRIPTION_APP_HEADER,
  type OwnerScope,
  type SubscriptionApp,
} from '@liveworkspace/subscription';
import { bearerOf } from './account';
import { appKeys, type Env } from './env';
import { badRequest, json, methodNotAllowed, notFound, readObject, refusal } from './http';
import { addToGauge, removeFromGauge } from './meters/gauges';
import { spend } from './meters/spend';
import { readCoverage, syncOrganisation } from './organisations';
import { handleOwnSpace } from './own-spaces/route';
import { paidBy } from './payers/leaving';
import { ownerNamed, payerNamed } from './spaces';
import { entitlementAt } from './subscriptions/entitlement';
import { isLive, liveUntil } from './subscriptions/state';
import { readNamed, readSubscription } from './subscriptions/store';

/** The app this request speaks for, or null when it doesn't carry that app's key. */
async function callerApp(request: Request, env: Env): Promise<SubscriptionApp | null> {
  const app = request.headers.get(SUBSCRIPTION_APP_HEADER);
  if (!isSubscriptionApp(app)) return null;
  return (await matchesServiceKey(bearerOf(request), appKeys(env, app))) ? app : null;
}

const isWhole = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

const isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max;

type Body = Record<string, unknown> & { owner: OwnerScope };

async function entitlement(env: Env, body: Body, now: number): Promise<Response> {
  // Named as it was asked: the caller matches on it.
  return json(
    entitlementAt(body.owner, (await readNamed(env.SUBSCRIPTION_DB, body.owner)).row, now),
  );
}

async function spending(env: Env, body: Body, now: number): Promise<Response> {
  const { owner, meter, amount } = body;
  if (!isSpendMeter(meter) || !isWhole(amount, 1, SPEND_AMOUNT_MAX)) return badRequest();
  return json(await spend(env.SUBSCRIPTION_DB, owner, meter, amount, now));
}

async function gauging(env: Env, body: Body, now: number): Promise<Response> {
  const { owner, gauge, op, key } = body;
  if (!isGauge(gauge)) return badRequest();
  const db = env.SUBSCRIPTION_DB;
  if ((op !== 'add' && op !== 'remove') || !isText(key, GAUGE_KEY_MAX)) return badRequest();
  return json(await (op === 'add' ? addToGauge : removeFromGauge)(db, owner, gauge, key, now));
}

// No limit is an item's standing count any more: Knowledgebase Pages left the tiers (owner, 2026-12-06), and Automation
// Rules after them (Work Tracker 2069). An api from before still reports its own, and is let through, uncounted, so no
// page or rule fails to be added while the two deploy. Remove once every api is past it.
const RETIRED_METERS = new Set(['pages', 'rules']);

async function itemCount(_env: Env, body: Body): Promise<Response> {
  if (typeof body.meter !== 'string' || !RETIRED_METERS.has(body.meter)) return badRequest();
  return json({ ok: true, used: 0, limit: null, tier: 'free' });
}

/**
 * Whether an organisation pays for its spaces now, its covered ones brought up to date first (`syncOrganisation`).
 * Accounts asks before it refuses a member for a space in one (subscription.md "Organisations"): a space made a moment
 * ago has no row of its own until the next sweep. `all` is whether one made next will be covered too. Accounts' own
 * question, so only its key asks it.
 */
async function organisationCovers(env: Env, organisation: unknown, now: number): Promise<Response> {
  const owner = payerNamed(organisation);
  const id = organisationIdOf(owner);
  if (!id) return badRequest();
  // One that doesn't pay covers nothing, and nothing is asked or written about it.
  const row = await readSubscription(env.SUBSCRIPTION_DB, organisationScope(id));
  if (row === null || !isLive(row, now)) return json({ covered: false, all: false });
  if ((await syncOrganisation(env, id, now)) === 'unknown')
    return refusal('accounts_unavailable', { 'Retry-After': '5' });
  const { all } = await readCoverage(env.SUBSCRIPTION_DB, organisationScope(id));
  return json({ covered: true, all });
}

async function paysFor(env: Env, account: unknown): Promise<Response> {
  if (!isText(account, 128)) return badRequest();
  const db = env.SUBSCRIPTION_DB;
  const spaces = [];
  for (const { owner } of await paidBy(db, account)) {
    const row = await readSubscription(db, owner);
    // When it will end once they have gone: a renewing one's paid period, without the days a renewal is waited for.
    if (row && isLive(row, Date.now()))
      spaces.push({ owner, endsAt: row.state === 'active' ? row.period_end : liveUntil(row) });
  }
  return json({ spaces });
}

const ROUTES: Record<string, (env: Env, body: Body, now: number) => Promise<Response>> = {
  '/entitlement': entitlement,
  '/spend': spending,
  '/gauge': gauging,
  '/item-count': itemCount,
};

export async function handleInternal(request: Request, env: Env, path: string): Promise<Response> {
  const app = await callerApp(request, env);
  if (!app) return refusal('unauthorised');
  if (path === '/organisation' && app === 'liveworkspace.app') {
    if (request.method !== 'POST') return methodNotAllowed('POST');
    return organisationCovers(env, (await readObject(request))?.organisation, Date.now());
  }
  // What a closing account pays for, for accounts to tell it (subscription.md "Whose card pays"): only its key asks.
  if (path === '/pays' && app === 'liveworkspace.app') {
    if (request.method !== 'POST') return methodNotAllowed('POST');
    return paysFor(env, (await readObject(request))?.account);
  }
  // Accounts' word on whose own space is which (003-accounts/own-space.md): only its key says so.
  if (path === '/own-space' && app === 'liveworkspace.app') {
    if (request.method !== 'POST') return methodNotAllowed('POST');
    return handleOwnSpace(env, await readObject(request), Date.now());
  }
  const route = Object.hasOwn(ROUTES, path) ? ROUTES[path] : undefined;
  if (!route) return notFound();
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const body = await readObject(request);
  const owner = ownerNamed(body?.owner);
  if (!body || !owner) return badRequest();
  return route(env, { ...body, owner }, Date.now());
}
