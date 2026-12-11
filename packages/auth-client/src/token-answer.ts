// The page's ask for an access token (POST <api>/auth/token, app-auth.ts `token`), read into one of three answers
// (liveworkspace/docs/specs/003-accounts/accounts.md "An answer that never came"): signed in, signed out, or unknown.
// Only the api's own word is "signed out": a 401 with `signedIn: false`, or an ok answer saying so. A request that
// fails, times out, or answers anything else (a 5xx, a 408 or 429, a body that is not the answer) is unknown: the
// session may well be there, so the page asks again rather than settling as a guest, whose reads of the person's
// private items would answer not found.

// `tokenAgeMs`: how old the session's ID token is, by the api's clock, when the api says (app-auth.ts `tokenAge`).
export type TokenSession<User> = {
  accessToken: string;
  expiresAt: number;
  user: User;
  tokenAgeMs?: number;
};

export type TokenAnswer<Session> =
  | { kind: 'signed-in'; session: Session }
  | { kind: 'signed-out' }
  | { kind: 'unknown'; reason: string };

/** How long one ask waits before it counts as unknown. A refresh that stalls upstream must not hold the page. Kept above
 *  the API's own limit on its accounts call (`TOKEN_REQUEST_TIMEOUT_MS`, 8 s), so a slow accounts site answers the
 *  API's 503 first, and a refresh the accounts site did finish is not cut off with its new refresh cookie in flight. */
export const TOKEN_TIMEOUT_MS = 10_000;

/** The steps between asks while the answer stays unknown: quick at first, then every 15 s until one comes. Each wait
 *  is drawn between half and all of its step (retryDelay). */
export const TOKEN_RETRY_DELAYS_MS: readonly number[] = [1_000, 2_000, 4_000, 8_000, 15_000];

/** The longest wait between two asks: the last step, which jitter only ever shortens. */
export const TOKEN_RETRY_CAP_MS = 15_000;

/** The wait after the `attempt`th unknown answer (from 0): its step, times a factor in [0.5, 1] ("equal jitter"), so
 *  the pages of one outage don't all ask in step, and never longer than TOKEN_RETRY_CAP_MS. */
export function retryDelay(
  attempt: number,
  delays: readonly number[] = TOKEN_RETRY_DELAYS_MS,
  random: () => number = Math.random,
): number {
  const step = Math.min(delays[Math.min(attempt, delays.length - 1)]!, TOKEN_RETRY_CAP_MS);
  const factor = 0.5 + Math.min(Math.max(random(), 0), 1) * 0.5;
  return Math.round(step * factor);
}

/** What an unknown answer's reason says went wrong: no answer in time, a request that never got an answer (offline,
 *  a dropped connection), or an answer the page could not use (a 5xx, a 408 or 429, a body that is not the answer). */
export type UnknownReason = 'timeout' | 'network' | 'server';

export function unknownReasonOf(reason: string): UnknownReason {
  if (reason === 'timeout') return 'timeout';
  return reason.startsWith('status ') ? 'server' : 'network';
}

/** Something that says "ask again now": subscribe with the callback, get back the unsubscribe. */
export type Wake = (onWake: () => void) => () => void;

// The loops waiting on an answer, for askAgainNow.
const askNowListeners = new Set<() => void>();

/** Ask again at once, in every first-answer loop on the page (the notice's Try Again). Answers whether any loop was
 *  listening: false means nothing is asking (the code that asks has not arrived), so the caller reloads instead. */
export function askAgainNow(): boolean {
  for (const listener of askNowListeners) listener();
  return askNowListeners.size > 0;
}

type WakeWindow = Pick<Window, 'addEventListener' | 'removeEventListener'> & {
  document: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>;
};

/** The moments an unknown answer is worth asking again for straight away: the page comes back into view (a tab Safari
 *  brings back from the background), is restored from the back-forward cache, the browser comes back online, or the
 *  person asks (askAgainNow). Without a window, only askAgainNow. */
export function browserWake(
  win: WakeWindow | null = typeof window === 'undefined' ? null : window,
): Wake {
  return (onWake) => {
    const now = () => onWake();
    askNowListeners.add(now);
    if (!win) return () => void askNowListeners.delete(now);
    const doc = win.document;
    const visible = () => {
      if (doc.visibilityState === 'visible') onWake();
    };
    const shown = (event: Event) => {
      if ((event as PageTransitionEvent).persisted) onWake();
    };
    doc.addEventListener('visibilitychange', visible);
    win.addEventListener('pageshow', shown);
    win.addEventListener('online', now);
    return () => {
      askNowListeners.delete(now);
      doc.removeEventListener('visibilitychange', visible);
      win.removeEventListener('pageshow', shown);
      win.removeEventListener('online', now);
    };
  };
}

type Body = {
  signedIn?: boolean;
  accessToken?: string;
  expiresAt?: number;
  user?: { id?: string };
  tokenAgeMs?: unknown;
};

/** Ask once. Never rejects. */
export async function askToken<User extends { id: string }>(
  apiBase: string,
  deps: { fetch?: typeof fetch; timeoutMs?: number } = {},
): Promise<TokenAnswer<TokenSession<User>>> {
  const doFetch = deps.fetch ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? TOKEN_TIMEOUT_MS);
  try {
    const res = await doFetch(`${apiBase}/auth/token`, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    });
    let body: Body | null = null;
    try {
      body = (await res.json()) as Body;
    } catch {
      body = null;
    }
    if (body?.signedIn === false && (res.ok || res.status === 401)) return { kind: 'signed-out' };
    if (res.ok && body?.signedIn === true && body.accessToken && body.user?.id) {
      return {
        kind: 'signed-in',
        session: {
          accessToken: body.accessToken,
          expiresAt: body.expiresAt ?? 0,
          user: body.user as User,
          ...(typeof body.tokenAgeMs === 'number' ? { tokenAgeMs: body.tokenAgeMs } : {}),
        },
      };
    }
    return { kind: 'unknown', reason: `status ${res.status}` };
  } catch (err) {
    return {
      kind: 'unknown',
      reason: controller.signal.aborted ? 'timeout' : err instanceof Error ? err.name : 'error',
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Ask until the api says signed in or signed out, one ask at a time, waiting retryDelay between asks. For the page's
 *  first answer, which decides who is reading: an unknown one never settles as signed out. A wake (browserWake by
 *  default) ends a wait at once; one that comes while an ask is out makes the next ask follow it with no wait, and
 *  never cuts the ask short: its refresh may have rotated the refresh token, and only its answer carries the new
 *  cookie. */
export async function askTokenUntilKnown<Session>(
  ask: () => Promise<TokenAnswer<Session>>,
  deps: {
    delays?: readonly number[];
    wait?: (ms: number) => Promise<void>;
    random?: () => number;
    wake?: Wake;
    onUnknown?: (reason: string, attempt: number) => void;
  } = {},
): Promise<Exclude<TokenAnswer<Session>, { kind: 'unknown' }>> {
  const delays = deps.delays ?? TOKEN_RETRY_DELAYS_MS;
  const wait = deps.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let woken = false;
  let endWait: (() => void) | null = null;
  const stop = (deps.wake ?? browserWake())(() => {
    woken = true;
    endWait?.();
  });
  try {
    for (let attempt = 0; ; attempt++) {
      woken = false;
      const answer = await ask();
      if (answer.kind !== 'unknown') return answer;
      deps.onUnknown?.(answer.reason, attempt);
      if (woken) continue;
      await new Promise<void>((resolve) => {
        endWait = resolve;
        void wait(retryDelay(attempt, delays, deps.random)).then(resolve);
      });
      endWait = null;
    }
  } finally {
    stop();
  }
}
