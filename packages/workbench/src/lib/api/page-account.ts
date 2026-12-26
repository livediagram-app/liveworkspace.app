// One page, one account (liveworkspace/docs/specs/003-accounts/accounts.md "A session that ended under an open page"):
// the session cookie is the whole browser's, so a page left open while someone else signs in from another tab would be
// handed their token and save its own work as them. Every editor's AccountsBridge passes each answer through here: one
// for another account than the page's first is no session of this page's, so it reads as signed out.
import type { TokenAnswer } from '@liveworkspace/auth-client/token-answer';

let account: string | null = null;

export function keepToPageAccount<S extends { user: { id: string } }>(
  answer: TokenAnswer<S>,
): TokenAnswer<S> {
  if (answer.kind !== 'signed-in') return answer;
  account ??= answer.session.user.id;
  return answer.session.user.id === account ? answer : { kind: 'signed-out' };
}

/** Test seam. */
export function resetPageAccountForTests(): void {
  account = null;
}
