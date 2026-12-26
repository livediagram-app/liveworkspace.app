'use client';

import { useSyncExternalStore } from 'react';
import {
  subscribeTokenTrouble,
  tokenTrouble,
  type TokenTrouble,
} from '../../lib/api/token-answer-note';
import { useSignInLapsed } from '../../lib/save-health';
import { useAuthHrefs } from './auth-routes';
import { TopCenterBanner, TopCenterRow } from './TopCenter';

const none = () => null;

/** Why this page's changes have no session to save with, or null (docs/specs/007-editor/load-recovery.md "Signed out
 *  under an open page"): a session that ended is told at once, one that can't be reached only while something waits on
 *  it, so a moment's blip says nothing. */
export function useSessionTrouble(waiting = 0): TokenTrouble | null {
  const token = useSyncExternalStore(subscribeTokenTrouble, tokenTrouble, none);
  const lapsed = useSignInLapsed();
  if (token === 'unreachable') return lapsed || waiting > 0 ? token : null;
  return token ?? (lapsed ? 'signed-out' : null);
}

export function sessionCopy(trouble: TokenTrouble, waiting: number): string {
  const wait = waiting === 1 ? '1 change waits' : `${waiting} changes wait`;
  if (trouble === 'unreachable')
    return waiting > 0
      ? `Can’t reach your account, so nothing is saving yet. ${wait} in this browser. Retrying.`
      : 'Can’t reach your account, so nothing is saving yet. Retrying, so keep this tab open.';
  return waiting > 0
    ? `You’re signed out, so nothing is saving. ${wait} in this browser until you sign in again.`
    : 'You’re signed out, so nothing is saving. Sign in again and keep this tab open.';
}

/** Stays up until changes save again: hours of work were lost behind toasts that came and went. Sign In Again opens
 *  another tab, so this one keeps what it holds and saves it once the session is back. */
export function SessionBanner({
  trouble,
  waiting = 0,
}: {
  trouble: TokenTrouble;
  waiting?: number;
}) {
  const { signInHref } = useAuthHrefs();
  return (
    <TopCenterRow across>
      <TopCenterBanner
        tone="danger"
        shape="card"
        className="max-w-[48rem] gap-3 px-4 py-2.5 text-sm font-medium"
      >
        <span role="status" className="leading-snug">
          {sessionCopy(trouble, waiting)}
        </span>
        {trouble === 'signed-out' ? (
          <a
            href={signInHref}
            target="_blank"
            rel="noopener"
            className="shrink-0 font-semibold underline underline-offset-2"
          >
            Sign In Again
          </a>
        ) : null}
      </TopCenterBanner>
    </TopCenterRow>
  );
}
