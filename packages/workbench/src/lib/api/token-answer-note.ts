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

function release(): void {
  heldSince = null;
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
  last = kind;
  heldSince = kind === 'signed-out' ? now : null;
  if (kind === 'signed-out') listenForRelease();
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
}
