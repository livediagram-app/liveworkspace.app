// Who a request calls the apps as, and the one judge of an app that refuses the token (liveworkspace/docs/specs/021-mcp/
// mcp.md "One app refusing"; Work Tracker 2117). An app's 401 alone proves nothing: its api may have lost its own
// settings. liveworkspace is asked again, and only its clear yes makes the 401 that app's failure.
import type { AppId } from './apps';
import { liveNow } from './bearer';
import type { Env } from './env';

/** The token is dead, or can't be shown to be live: the whole request answers 401 so the client signs in again. */
export class TokenRefused extends Error {
  readonly app: AppId;
  constructor(app: AppId) {
    super(`${app} refused the token`);
    this.app = app;
  }
}

/** One app can't be used while the token is good: its message is for the assistant, and the other apps go on. */
export class AppUnavailable extends Error {
  constructor(app: AppId) {
    super(unreachableWords([app]));
  }
}

function unreachableWords(apps: readonly AppId[]): string {
  const names = new Intl.ListFormat('en-GB').format(apps);
  return (
    `${names} couldn’t be reached just now: the sign-in is fine, but ${names} ${apps.length > 1 ? 'aren’t' : 'isn’t'} ` +
    'accepting it. The other apps still work, and signing in again won’t help.'
  );
}

/** One request's way to the apps: the account token they are called with, and what it made of each that failed. */
export type Caller = {
  token: string;
  /** What an app's 401 means, to be thrown. liveworkspace is asked once a request, however many apps refuse. */
  refusedBy: (app: AppId) => Promise<TokenRefused | AppUnavailable>;
  /** An app that says itself it can check no token: no 401 to judge. */
  unavailable: (app: AppId) => AppUnavailable;
  /** The apps this request went on without, in words; null when it reached every app it asked. */
  leftOut: () => string | null;
};

export function callerFor(env: Env, token: string): Caller {
  let live: Promise<boolean> | null = null;
  const out = new Set<AppId>();
  const unavailable = (app: AppId, why: string) => {
    // Never the token: the app is what needs looking at.
    if (!out.has(app)) console.warn(why, { app });
    out.add(app);
    return new AppUnavailable(app);
  };
  return {
    token,
    refusedBy: async (app) => {
      live ??= liveNow(env, token);
      return (await live)
        ? unavailable(app, '[mcp] app refused a live token')
        : new TokenRefused(app);
    },
    unavailable: (app) => unavailable(app, '[mcp] app can check no token'),
    leftOut: () => (out.size ? unreachableWords([...out]) : null),
  };
}
