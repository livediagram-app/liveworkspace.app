// What the session's last token ask answered (@liveworkspace/auth-client/token-answer: signed in, signed out or
// unknown), noted by each editor's AccountsBridge and read by the api core (core.ts) when a signed-in page has no
// token to send. `Auth.NoSessionToken` alone could not say whether the session had ended or the ask never got an
// answer (the api or the accounts Worker unreachable, a laptop waking before its network): the second now also
// warns `SessionToken.Unreachable` (each product's docs/specs/007-editor/load-recovery.md, Work Tracker 1624).
// Module-level like the token provider: one page, one session.
export type NotedTokenAnswer = 'signed-in' | 'signed-out' | 'unknown';

// A signed-out answer holds the page's next asks (liveworkspace/docs/specs/003-accounts/accounts.md "A session that
// ended under an open page"): a tab left open after its session ended asked twice for every save, poll and resync,
// several hundred 401s an hour from one tab. The hold lifts after SIGNED_OUT_HOLD_MS, or sooner when the page comes
// back into view, regains focus or comes back online, the moments a sign-in elsewhere is likeliest to have happened.
export const SIGNED_OUT_HOLD_MS = 5 * 60_000;

let last: NotedTokenAnswer | null = null;
let heldSince: number | null = null;
let listening = false;

// A request of a signed-in page had no token to send, and none has come since (core.ts `apiHeaders`).
let missing = false;
const troubleListeners = new Set<() => void>();
const backListeners = new Set<() => void>();

function tell(listeners: ReadonlySet<() => void>): void {
  for (const l of [...listeners]) l();
}

function release(): void {
  const held = heldSince !== null;
  heldSince = null;
  if (held) tell(backListeners);
}

/** Calls `listener` when a session that was gone may be back: the api has answered signed in again, or the page's hold
 *  on asking has just lifted, so a save that waits is worth sending now rather than on its retry timer. */
export function onSessionMayBeBack(listener: () => void): () => void {
  backListeners.add(listener);
  return () => void backListeners.delete(listener);
}

/** Note whether a signed-in page's last request had no token to send (true) or had one (false). */
export function noteTokenMissing(next: boolean): void {
  if (next === missing) return;
  missing = next;
  tell(troubleListeners);
}

/** Why this signed-in page has no token to send: its session has ended, or the ask for one gets no answer. Null while
 *  it has one. */
export type TokenTrouble = 'signed-out' | 'unreachable';
export const tokenTrouble = (): TokenTrouble | null =>
  !missing ? null : last === 'signed-out' ? 'signed-out' : 'unreachable';

export function subscribeTokenTrouble(listener: () => void): () => void {
  troubleListeners.add(listener);
  return () => void troubleListeners.delete(listener);
}

function listenForRelease(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('focus', release);
  window.addEventListener('online', release);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') release();
  });
}

export function noteTokenAnswer(kind: NotedTokenAnswer, now: number = Date.now()): void {
  const before = last;
  last = kind;
  heldSince = kind === 'signed-out' ? now : null;
  if (kind === 'signed-out') listenForRelease();
  if (kind === before) return;
  if (kind === 'signed-in') missing = false;
  tell(troubleListeners);
  if (kind === 'signed-in' && before !== null) tell(backListeners);
}

export function lastTokenAnswer(): NotedTokenAnswer | null {
  return last;
}

/** Whether a signed-out answer still holds this page's token asks. */
export function signedOutHeld(now: number = Date.now()): boolean {
  return heldSince !== null && now - heldSince < SIGNED_OUT_HOLD_MS;
}

/** Test seam. */
export function resetTokenAnswerForTests(): void {
  last = null;
  heldSince = null;
  missing = false;
}
