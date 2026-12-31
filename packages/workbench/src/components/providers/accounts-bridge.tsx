'use client';

// The signed-in session of an editor, from the liveworkspace accounts Worker by way of the app's own api. The refresh
// token never reaches the page: it lives in an HttpOnly cookie on /api/auth, and the page asks POST /api/auth/token for a
// short-lived access token, held in memory. A browser with no signed-in hint asks nothing.
//
// Load it lazily through `createAuthProvider`, so a route's first load stays free of it.
import { namesOf } from '@liveworkspace/auth-client/account-names';
import { askSignOut } from '@liveworkspace/auth-client/sign-out';
import { retrySilentSignIn } from '@liveworkspace/auth-client/silent';
import { askToken, type TokenAnswer } from '@liveworkspace/auth-client/token-answer';
import { onProfileSaved } from '@liveworkspace/settings-ui/profile-events';
import { useEffect } from 'react';
import { API_BASE } from '../../lib/api/base';
import { askFirstSession } from '../../lib/api/first-session-ask';
import { keepToPageAccount } from '../../lib/api/page-account';
import { noteTokenAnswer } from '../../lib/api/token-answer-note';
import { setOwnPicture } from '../../lib/own-picture';
import { DEFERRED_AUTH_DEFAULT, type DeferredAuthState } from './deferred-auth';

type SessionUser = {
  id: string;
  email: string | null;
  givenName?: string | null;
  familyName?: string | null;
  name: string | null;
  picture?: string | null;
  pictureHidden?: boolean;
  color?: string | null;
};
type Session = { accessToken: string; expiresAt: number; user: SessionUser; tokenAgeMs?: number };

// Refreshed this long before the token expires, so a request never goes out with one that lapses in flight.
const EXPIRY_MARGIN_MS = 60_000;

export type AccountsBridgeOptions = {
  readSignedInHint: () => boolean;
  /** Where this app keeps when Show My Google Picture was last saved in this browser. */
  pictureSavedAtKey: string;
  /** Drops what this browser holds of the account's own work, on sign out and once its session has gone. */
  forgetAccount: () => Promise<unknown>;
};

export function createAccountsBridge({
  readSignedInHint,
  pictureSavedAtKey,
  forgetAccount,
}: AccountsBridgeOptions) {
  let current: Session | null = null;
  let inflight: Promise<Session | null> | null = null;
  const pictureSavedAt = (): number => {
    try {
      return Number(localStorage.getItem(pictureSavedAtKey)) || 0;
    } catch {
      return 0;
    }
  };
  const notePictureSaved = () => {
    try {
      localStorage.setItem(pictureSavedAtKey, String(Date.now()));
    } catch {
      // Storage is blocked: the setting holds from the next token on.
    }
  };
  let lastAnswer: TokenAnswer<Session> = { kind: 'signed-out' };

  async function requestSession(): Promise<Session | null> {
    lastAnswer = keepToPageAccount(await askToken<SessionUser>(API_BASE));
    noteTokenAnswer(lastAnswer.kind);
    return lastAnswer.kind === 'signed-in' ? lastAnswer.session : null;
  }

  // One made before the picture setting was saved says the old setting: ask once more.
  async function freshSession(): Promise<Session | null> {
    const session = await requestSession();
    const age = session?.tokenAgeMs;
    if (age === undefined || Date.now() - age >= pictureSavedAt()) return session;
    return (await requestSession()) ?? session;
  }

  function refresh(): Promise<Session | null> {
    inflight ??= freshSession()
      .then((session) => {
        current = session;
        setOwnPicture(
          session && { picture: session.user.picture, hidden: session.user.pictureHidden === true },
        );
        return session;
      })
      .finally(() => {
        inflight = null;
      });
    return inflight;
  }

  async function getToken(opts?: { skipCache?: boolean }): Promise<string | null> {
    if (!opts?.skipCache && current && current.expiresAt - EXPIRY_MARGIN_MS > Date.now())
      return current.accessToken;
    return (await refresh())?.accessToken ?? null;
  }

  async function endSession(returnTo = '/', noteHereOnly = false): Promise<string | null> {
    current = null;
    setOwnPicture(null);
    await forgetAccount();
    return (await askSignOut(returnTo, { apiBase: API_BASE, noteHereOnly })).next;
  }

  function stateOf(session: Session | null): DeferredAuthState {
    if (!session) return { ...DEFERRED_AUTH_DEFAULT, authLoaded: true };
    const { user } = session;
    return {
      authLoaded: true,
      isSignedIn: true,
      userId: user.id,
      user: {
        id: user.id,
        ...namesOf(user),
        username: null,
        email: user.email,
        createdAt: null,
        colour: user.color ?? null,
      },
      getToken,
      signOut: async (opts) => {
        const to = opts?.redirectUrl ?? '/';
        window.location.assign((await endSession(to, opts?.accountClosed !== true)) ?? to);
      },
      deleteAccount: async () => void (await endSession()),
    };
  }

  async function initialSession(onUnreachable: () => void): Promise<Session | null> {
    if (!readSignedInHint()) return null;
    const answer = await askFirstSession<Session>(
      async () => {
        const session = await refresh();
        return session ? { kind: 'signed-in', session } : lastAnswer;
      },
      { onUnreachable },
    );
    if (answer.kind === 'signed-in') return answer.session;
    await forgetAccount();
    // The page is leaving for the sign-in, so nothing here may settle first.
    if (retrySilentSignIn()) return new Promise<never>(() => {});
    return null;
  }

  return function AccountsBridge({ onState }: { onState: (state: DeferredAuthState) => void }) {
    useEffect(
      () =>
        onProfileSaved((saved) => {
          if (saved.patch.showPicture !== undefined) notePictureSaved();
        }),
      [],
    );
    useEffect(() => {
      let live = true;
      const unreachable = () => {
        if (live) onState({ ...DEFERRED_AUTH_DEFAULT, accountUnreachable: true });
      };
      void initialSession(unreachable).then((session) => {
        if (live) onState(stateOf(session));
      });
      return () => {
        live = false;
      };
    }, [onState]);
    return null;
  };
}
