// Someone who paid has gone (an account closed, a team deleted, an organisation closed), so the subscription service is
// told at once and cancels what they paid for (liveworkspace/docs/specs/019-subscription/subscription.md "When the
// owner is deleted"). Only a nudge: it names owners and carries no key, and the service asks this Worker about each
// (`POST /api/account/internal/owners/gone`) before it cancels anything. Best effort, after the answer: one that fails
// is logged, and the service's own hourly ask finds the owner instead.
import type { Env } from './env.ts';

// The service's door, reached through the binding (the host is never looked up).
const POKE_URL = 'https://subscription/api/subscription/owners-gone';
const POKE_TIMEOUT_MS = 5_000;
// Owners one poke names, so its body stays within what the service reads.
const POKE_OWNERS_MAX = 80;
// An organisation closes in the same write as its last team's leaving, whichever way that was, so the ones closed this
// lately are named too rather than each way saying so.
const JUST_CLOSED_MS = 60_000;
const JUST_CLOSED_MAX = 20;

/** `teams`: deleted, or moved between organisations, which may leave whoever pays for one out of it. */
type Gone = { person?: string; teams?: readonly string[] };

/** Names the owners that went, with any organisation closed just now. Never throws, and never holds the answer up. */
export function pokeBilling(
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void,
  gone: Gone = {},
): void {
  if (env.SUBSCRIPTION) waitUntil(sendPoke(env, env.SUBSCRIPTION, gone));
}

/** Names people who may have left something their card pays for (accounts.md "Telling billing"): whoever left a space, was
 *  removed, lost admin or closed their account. Accounts doesn't know who pays, so it names them all. Never throws. */
export async function nudgeAboutPeople(env: Env, people: readonly string[]): Promise<void> {
  if (!env.SUBSCRIPTION || people.length === 0) return;
  try {
    await post(env.SUBSCRIPTION, { people });
  } catch (error) {
    warnFailed(error);
  }
}

async function post(service: Fetcher, body: { owners?: string[]; people?: readonly string[] }) {
  const response = await service.fetch(POKE_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(POKE_TIMEOUT_MS),
  });
  await response.body?.cancel();
  // 404: Pro is off there, so nobody has a subscription.
  if (!response.ok && response.status !== 404)
    console.warn('[accounts] billing poke not taken', { status: response.status });
}

const warnFailed = (error: unknown) =>
  console.warn('[accounts] billing poke failed', {
    error: error instanceof Error ? error.name : 'fetch_failed',
  });

async function sendPoke(env: Env, service: Fetcher, gone: Gone, now = Date.now()): Promise<void> {
  try {
    const { results } = await env.AUTH_DB.prepare(
      'SELECT id FROM organisation WHERE deletedAt >= ? ORDER BY deletedAt DESC LIMIT ?',
    )
      .bind(now - JUST_CLOSED_MS, JUST_CLOSED_MAX)
      .all<{ id: string }>();
    const owners = [
      ...(gone.person ? [`p:${gone.person}`] : []),
      ...results.map(({ id }) => `o:${id}`),
      ...(gone.teams ?? []).map((id) => `t:${id}`),
    ].slice(0, POKE_OWNERS_MAX);
    if (owners.length === 0) return;
    await post(service, { owners });
  } catch (error) {
    warnFailed(error);
  }
}
