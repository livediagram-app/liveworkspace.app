// What the session's last token ask answered (@liveworkspace/auth-client/token-answer: signed in, signed out or
// unknown), noted by each editor's AccountsBridge and read by the api core (core.ts) when a signed-in page has no
// token to send. `Auth.NoSessionToken` alone could not say whether the session had ended or the ask never got an
// answer (the api or the accounts Worker unreachable, a laptop waking before its network): the second now also
// warns `SessionToken.Unreachable` (each product's docs/specs/007-editor/load-recovery.md, Work Tracker 1624).
// Module-level like the token provider: one page, one session.
export type NotedTokenAnswer = 'signed-in' | 'signed-out' | 'unknown';

let last: NotedTokenAnswer | null = null;

export function noteTokenAnswer(kind: NotedTokenAnswer): void {
  last = kind;
}

export function lastTokenAnswer(): NotedTokenAnswer | null {
  return last;
}

/** Test seam. */
export function resetTokenAnswerForTests(): void {
  last = null;
}
