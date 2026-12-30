// How many people a space may hold (liveworkspace/docs/specs/019-subscription/subscription.md "Tiers and limits"): 5 on
// Free, no limit on Pro, joined and invited counted together. Which it is, the subscription service says; this Worker
// asks only when Free's own limit would refuse someone, so an ordinary invite asks nothing. Out of reach, a space at
// Free's limit takes nobody until it can be asked: never a guess either way.

import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import {
  personScope,
  SUBSCRIPTION_API_URL,
  SUBSCRIPTION_APP_HEADER,
  subscriptionClientOf,
  teamScope,
  TIER_LIMITS,
  type SubscriptionClient,
} from '@liveworkspace/subscription';
import type { Env } from '../env.ts';
import { fail, type Result } from './shared.ts';

/** What every space holds where there is no Pro (`PRO_ENABLED` off: a self-hosted copy), as all of them did before it. */
export const MEMBERS_WITHOUT_PRO = 200;

/** A limit as SQL compares it: none is a number no space reaches. */
export const NO_MEMBER_LIMIT = 1_000_000_000;

/** The most people a space holding `people` may hold, or that nobody can say. */
export type SpaceLimit = (teamId: string, people: number) => Promise<number | 'unknown'>;

/** For a caller with no service to ask: tests of everything else about a team. */
export const withoutPro: SpaceLimit = async () => MEMBERS_WITHOUT_PRO;

const APP = 'liveworkspace.app';
const CALL_TIMEOUT_MS = 5_000;

type Paying = { covered: boolean; all: boolean };

/** Whether an organisation pays for its spaces now, asked fresh: a space made in it a moment ago has no plan of its own
 *  until the service hears of it, which asking also does. Null when the service can't say. */
async function organisationPays(env: Env, organisationId: string): Promise<Paying | null> {
  if (!env.SUBSCRIPTION || !env.SUBSCRIPTION_KEY) return null;
  try {
    const response = await env.SUBSCRIPTION.fetch(
      `${env.SUBSCRIPTION_URL ?? SUBSCRIPTION_API_URL}/internal/organisation`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${env.SUBSCRIPTION_KEY}`,
          [SUBSCRIPTION_APP_HEADER]: APP,
        },
        body: JSON.stringify({ organisation: `o:${organisationId}` }),
        signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      },
    );
    if (!response.ok) return null;
    const read = (await response.json()) as Partial<Paying> | null;
    return { covered: read?.covered === true, all: read?.all === true };
  } catch {
    return null;
  }
}

/** The limit Free and Pro set, for this Worker's env. */
export function spaceLimitOf(
  env: Env,
  client: SubscriptionClient = subscriptionClientOf(env, APP),
): SpaceLimit {
  return async (teamId, people) => {
    if (!client.enabled) return MEMBERS_WITHOUT_PRO;
    const free = TIER_LIMITS.free.spaceMembers ?? NO_MEMBER_LIMIT;
    if (people < free) return free;
    const account = myWorkOwner(teamId);
    const owner = account ? personScope(account) : teamScope(teamId);
    const read = async () => {
      const entitlement = await client.confirmedEntitlement(owner);
      if (entitlement === 'unknown') return 'unknown' as const;
      return entitlement?.limits.spaceMembers ?? NO_MEMBER_LIMIT;
    };
    const held = await read();
    if (held === 'unknown' || people < held) return held;
    // About to be refused: asked again past what is remembered, so a space that went Pro a moment ago is Pro here too.
    client.forget(owner);
    const now = await read();
    if (now === 'unknown' || people < now || account) return now;
    const row = await env.AUTH_DB.prepare('SELECT organisationId FROM team WHERE id = ?')
      .bind(teamId)
      .first<{ organisationId: string | null }>();
    if (!row?.organisationId) return now;
    const paying = await organisationPays(env, row.organisationId);
    if (!paying) return 'unknown';
    if (!paying.covered) return now;
    client.forget(owner);
    return read();
  };
}

/** What a space an organisation is about to make may hold: Pro's when it pays for every space it has. */
export type NewSpaceLimit = (organisationId: string, people: number) => Promise<number | 'unknown'>;

export function newSpaceLimitOf(
  env: Env,
  client: SubscriptionClient = subscriptionClientOf(env, APP),
): NewSpaceLimit {
  return async (organisationId, people) => {
    if (!client.enabled) return MEMBERS_WITHOUT_PRO;
    const free = TIER_LIMITS.free.spaceMembers ?? NO_MEMBER_LIMIT;
    if (people <= free) return free;
    const paying = await organisationPays(env, organisationId);
    if (!paying) return 'unknown';
    return paying.all ? (TIER_LIMITS.pro.spaceMembers ?? NO_MEMBER_LIMIT) : free;
  };
}

/** Why a space at `limit` takes nobody else, as every door that adds someone says it: `limit` is for the page's words. */
export function memberLimitRefusal(limit: number | 'unknown'): Result<never> {
  if (limit === 'unknown') return fail(503, 'plan_unavailable');
  return { ok: false, status: 409, error: 'member_limit_reached', extra: { limit } };
}
