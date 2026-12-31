// An app's server asking accounts which AI key applies to the person it serves, and for the key itself
// (liveworkspace/docs/specs/003-accounts/ai-keys.md "How an app's server gets the key"). Worker only: it sends the
// client secret and the person's own access token, and the answer may hold a customer's key, so:
// - it goes over the ACCOUNTS service binding and nowhere else: no public-route fallback, which accounts would refuse;
// - it gives up at a short deadline and never throws: any failure is `unavailable`, and the caller falls back;
// - nothing here logs, caches or keeps the answer; the caller uses the key for its one request and lets it go.
import { basicAuthorization, type ClientCredentials } from './oauth';
import { call, deadlineSignal } from './account-call';
import { UNCONFIRMED_SPACE, type AiSpace } from './ai-space';

export const AI_KEY_PATH = '/internal/ai-key';
// A model call waits on this before it starts, so it is short: accounts answers in a few ms over the binding.
export const AI_KEY_TIMEOUT_MS = 5_000;

export type AiKeyProvider = 'anthropic' | 'openai';
// A space's key, a My Work's included, is `team` on the wire.
export type AiKeySource = 'team';

export type AiKeyAnswer =
  // The key of the space asked about, for someone in it. `key` only for `want: 'key'`.
  | { status: 'key'; source: AiKeySource; provider: AiKeyProvider; model: string; key?: string }
  // The space has none, the person isn't in it, or no space was named: built-in AI answers.
  | { status: 'none' }
  // One is set but its sealed form no longer opens (a rotation gone wrong): the caller says so, never falls back
  // silently to built-in AI as if no key were set.
  | { status: 'unreadable'; source: AiKeySource }
  // Accounts could not answer (no binding, a refusal, a limit, a timeout): the caller treats it as no key.
  | { status: 'unavailable' }
  // AI is off (ai-keys.md "No AI"): the person's own choice, or the team's work turned off by its admins or its
  // organisation's ("No AI for a team or an organisation"). No model runs, on a key or on built-in AI.
  | { status: 'off'; by?: AiOffBy };

/** Who turned AI off: the person, the team's admins, or the team's organisation's. */
export type AiOffBy = 'account' | 'team' | 'organisation';
const isOffBy = (value: unknown): value is AiOffBy =>
  value === 'account' || value === 'team' || value === 'organisation';

const isProvider = (value: unknown): value is AiKeyProvider =>
  value === 'anthropic' || value === 'openai';
const isSource = (value: unknown): value is AiKeySource => value === 'team';

/** Which AI key applies to the person whose `accessToken` this is, in the space `spaceId` names (the stored item's,
 *  `itemSpaceId`); with `want: 'key'`, the key too. Never throws. */
export async function aiKeyFor(
  credentials: ClientCredentials,
  ask: { accessToken: string; spaceId: string | null; want: 'key' | 'which' },
  timeoutMs = AI_KEY_TIMEOUT_MS,
): Promise<AiKeyAnswer> {
  const binding = credentials.accounts;
  if (!binding || !ask.accessToken) return { status: 'unavailable' };
  let response: Response;
  try {
    response = await binding.fetch(new URL(AI_KEY_PATH, credentials.accountsUrl).href, {
      method: 'POST',
      headers: {
        authorization: basicAuthorization(credentials),
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        token: ask.accessToken,
        ...(ask.spaceId ? { teamId: ask.spaceId } : {}),
        want: ask.want,
      }),
      signal: deadlineSignal(timeoutMs),
    });
  } catch {
    return { status: 'unavailable' };
  }
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return { status: 'unavailable' };
  if (response.status === 403 && body.error === 'ai_off') {
    return isOffBy(body.by) ? { status: 'off', by: body.by } : { status: 'off' };
  }
  // Only an accounts Worker from before keys belonged to spaces names a person's own key: it is not used, or said to be
  // broken, whatever space was asked about.
  if ((response.ok || response.status === 409) && body.source === 'account')
    return { status: 'none' };
  if (response.status === 409 && body.error === 'ai_key_unreadable' && isSource(body.source)) {
    return { status: 'unreadable', source: body.source };
  }
  // A deployment that keeps no keys (no AI_KEY_SECRET) has none to apply: built-in AI answers, as Settings says.
  if (response.status === 503 && body.error === 'ai_keys_unavailable') return { status: 'none' };
  if (!response.ok) return { status: 'unavailable' };
  if (body.source === null) return { status: 'none' };
  if (!isSource(body.source) || !isProvider(body.provider) || typeof body.model !== 'string') {
    return { status: 'unavailable' };
  }
  const answer: AiKeyAnswer = {
    status: 'key',
    source: body.source,
    provider: body.provider,
    model: body.model,
  };
  if (ask.want === 'key') {
    if (typeof body.key !== 'string' || body.key.length === 0) return { status: 'unavailable' };
    answer.key = body.key;
  }
  return answer;
}

/** A request's caller, as an app's route context holds it, as far as asking for a key reads it. */
export type AiKeyCaller = {
  accountUserId: string | null;
  token?: unknown;
  workbench?: unknown;
  bearer?: string | null;
};

/** Whether an account has No AI on (ai-keys.md "No AI"), asked with the app's client credentials for an account it
 *  has already verified (an API token's, a workbench session's), where there is no access token for the key door.
 *  Never throws: any failure is `unavailable`, which the caller refuses in words rather than run AI on a guess. */
export async function aiOffFor(
  credentials: ClientCredentials,
  userId: string,
  fetcher: typeof fetch = fetch,
  // The team whose work it is: off there too when its admins or its organisation's turned AI off.
  teamId?: string | null,
): Promise<'off' | 'on' | 'unavailable'> {
  try {
    const response = await call(
      credentials,
      '/ai-off',
      {
        method: 'POST',
        body: { owner: userId, ...(teamId ? { teamId } : {}) },
        timeoutMs: AI_KEY_TIMEOUT_MS,
      },
      fetcher,
    );
    if (!response.ok) return 'unavailable';
    const body = (await response.json().catch(() => null)) as { off?: unknown } | null;
    if (typeof body?.off !== 'boolean') return 'unavailable';
    return body.off ? 'off' : 'on';
  } catch {
    return 'unavailable';
  }
}

/** Whether AI is off in a team's work by its admins or its organisation's, for an AI run no person's request is behind
 *  (ai-keys.md "No AI for a team or an organisation": liveknowledge's conflict check, an Automation's AI step), asked
 *  with the team alone. Never throws: any failure is `unavailable`, which the caller treats as off rather than send
 *  the team's work to a model on a guess. */
export async function teamAiOffFor(
  credentials: ClientCredentials,
  teamId: string,
  fetcher: typeof fetch = fetch,
): Promise<'off' | 'on' | 'unavailable'> {
  try {
    const response = await call(
      credentials,
      '/ai-off',
      { method: 'POST', body: { teamId }, timeoutMs: AI_KEY_TIMEOUT_MS },
      fetcher,
    );
    if (!response.ok) return 'unavailable';
    const body = (await response.json().catch(() => null)) as { off?: unknown } | null;
    if (typeof body?.off !== 'boolean') return 'unavailable';
    return body.off ? 'off' : 'on';
  } catch {
    return 'unavailable';
  }
}

/** The key that applies to the person a request is from, in the item's space (liveworkspace/docs/specs/003-accounts/
 *  ai-keys.md "Every AI feature honours the choice"): asked only for a signed-in person in person, their own bearer
 *  in hand. An account served through an API token or a workbench session (its MCP, its CLI) has no key to use, so
 *  built-in AI answers it (null), unless AI is off for it or in the space (`off`), asked by its id. Null for a guest, a
 *  link visitor and on a server with no accounts to ask (self-hosted). Never throws. */
export async function personAiKey(
  credentials: ClientCredentials | null,
  caller: AiKeyCaller,
  spaceId: AiSpace,
  door: typeof aiKeyFor = aiKeyFor,
  offDoor: typeof aiOffFor = aiOffFor,
): Promise<AiKeyAnswer | null> {
  if (!credentials || !caller.accountUserId) return null;
  if (spaceId === UNCONFIRMED_SPACE) return { status: 'unavailable' };
  if (caller.token || caller.workbench || !caller.bearer) {
    const off = await offDoor(credentials, caller.accountUserId, undefined, spaceId);
    if (off === 'off') return { status: 'off' };
    return off === 'unavailable' ? { status: 'unavailable' } : null;
  }
  return door(credentials, { accessToken: caller.bearer, spaceId, want: 'key' });
}
