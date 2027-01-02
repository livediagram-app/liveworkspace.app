// What the other services are told of someone's own space (liveworkspace/docs/specs/003-accounts/blueprints/own-space.md
// "The one call"), over the bindings and keys this Worker already has: the index, media through it, and subscription.
import { SUBSCRIPTION_API_URL, SUBSCRIPTION_APP_HEADER } from '@liveworkspace/subscription';
import type { Env } from '../env.ts';

/** `open`: media's alone, what was one person's gallery is everyone's in the space (./galleries.ts). */
export type OwnSpaceOp = 'convert' | 'put_back' | 'count' | 'point' | 'open';
export type OwnSpaceService = 'index' | 'media' | 'subscription';

/** What a service answered: its counts, and after `put_back` how much stayed (`left`). */
export type OwnSpaceAnswer = {
  counts?: Record<string, unknown>;
  left?: number;
  stripe?: string;
};

export type OwnSpaceCall = (
  service: OwnSpaceService,
  op: OwnSpaceOp,
  who: {
    personId: string;
    ownSpaceId: string;
    /** For the index: a space they deleted is still being emptied, which sees to what only they saw of it. */
    ending?: true;
  },
) => Promise<OwnSpaceAnswer | null>;

const TIMEOUT_MS = 45_000;

/** A guest has no plan, and their pictures stay in each app's own gallery for them (media.md "Owners"). */
export const servicesFor = (personId: string): OwnSpaceService[] =>
  personId.startsWith('guest_') ? ['index'] : ['media', 'index', 'subscription'];

/** Everything of one person's into the new form, in every service that has any. Media first and again last: a picture added
 *  while the files moved goes with the rest. False once one can't confirm it; what is done stays, and may be repeated. */
export async function convertEverywhere(
  call: OwnSpaceCall,
  who: { personId: string; ownSpaceId: string },
): Promise<boolean> {
  const steps: OwnSpaceService[] = who.personId.startsWith('guest_')
    ? ['index']
    : ['media', 'index', 'media', 'subscription'];
  for (const service of steps) if (!(await call(service, 'convert', who))) return false;
  return true;
}

/** Calls one service. Null, and logged, for anything but its answer: the caller tries again later. */
export const callOwnSpace =
  (env: Env): OwnSpaceCall =>
  async (service, op, who) => {
    try {
      const res = await send(env, service, { ...who, op });
      if (!res) return null;
      if (res.ok) return (await res.json()) as OwnSpaceAnswer;
      await res.body?.cancel();
      // Pro is off there, so nobody has a plan to move.
      if (service === 'subscription' && res.status === 404) return {};
      console.warn('[own-space] not taken', { service, op, status: res.status });
    } catch (error) {
      console.warn('[own-space] not taken', {
        service,
        op,
        error: error instanceof Error ? error.name : 'failed',
      });
    }
    return null;
  };

async function send(env: Env, service: OwnSpaceService, body: object): Promise<Response | null> {
  const init = (key: string, sent: object, headers: Record<string, string> = {}): RequestInit => ({
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}`, ...headers },
    body: JSON.stringify(sent),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (service === 'subscription') {
    // A copy with no subscription service has no plans.
    if (!env.SUBSCRIPTION || !env.SUBSCRIPTION_KEY) return Response.json({});
    return env.SUBSCRIPTION.fetch(
      `${env.SUBSCRIPTION_URL ?? SUBSCRIPTION_API_URL}/internal/own-space`,
      init(env.SUBSCRIPTION_KEY, body, { [SUBSCRIPTION_APP_HEADER]: 'liveworkspace.app' }),
    );
  }
  if (!env.INDEX_URL || !env.INDEX_MERGE_KEY) {
    console.warn('[own-space] index not configured');
    return null;
  }
  const fetcher = env.INDEX ? env.INDEX.fetch.bind(env.INDEX) : fetch;
  return fetcher(
    `${env.INDEX_URL}/internal/own-space`,
    init(env.INDEX_MERGE_KEY, service === 'media' ? { ...body, service } : body),
  );
}
