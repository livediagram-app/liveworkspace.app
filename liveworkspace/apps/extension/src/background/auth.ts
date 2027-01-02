// The person's workspace token (extension.md "Sign-in"): asked of liveworkspace.app with the browser's own cookies,
// held in memory and the session store (never on disk), renewed a minute before it runs out. A guest's answer is
// "signed out": the extension never acts as a guest.
import { teamsOfToken, type TokenTeam } from '@liveworkspace/index-client/browser';
import { workspaceOrigin } from '../shared/env';
import { RpcError } from '../shared/rpc';

export const RENEW_BEFORE_MS = 60_000;
const STORE_KEY = 'workspaceToken';

export type Held = {
  token: string;
  sub: string;
  email: string | null;
  /** The name on the account, for greetings; null when it has none or the read failed. */
  name?: string | null;
  expiresAt: number;
};

export type Session =
  | { signedIn: false }
  | {
      signedIn: true;
      sub: string;
      email: string | null;
      name: string | null;
      teams: TokenTeam[];
    };

type Deps = {
  /** Told whose each answer is, null for nobody's, before anyone acts on it (kept.ts). */
  keepFor?: (sub: string | null) => Promise<void>;
  fetch: typeof fetch;
  now: () => number;
  store: {
    get: () => Promise<Held | null>;
    set: (held: Held | null) => Promise<void>;
  };
};

const sessionStore: Deps['store'] = {
  get: async () =>
    ((await chrome.storage.session.get(STORE_KEY))[STORE_KEY] as Held | undefined) ?? null,
  set: async (held) => {
    if (held) await chrome.storage.session.set({ [STORE_KEY]: held });
    else await chrome.storage.session.remove(STORE_KEY);
  },
};

function emailOf(token: string): string | null {
  try {
    const part = token.split('.')[1] ?? '';
    const claims = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))) as {
      email?: unknown;
    };
    return typeof claims.email === 'string' ? claims.email : null;
  } catch {
    return null;
  }
}

/** Refuses an answer asked for before a sign-out (main.ts counts them), so none of it is kept. */
export function refuseAfterSignOut(asked: number, now: number) {
  if (asked !== now) throw new RpcError('signed_out', 'Sign in to liveworkspace');
}

export function createAuth(deps: Partial<Deps> = {}) {
  const doFetch = deps.fetch ?? ((input, init) => fetch(input, init));
  const now = deps.now ?? Date.now;
  const store = deps.store ?? sessionStore;
  let held: Held | null | undefined;
  // Whose the last token was; a forgotten one is still theirs until liveworkspace.app says otherwise.
  let account: string | null = null;
  let pending: Promise<Held | null> | null = null;
  // Counts the times it was forgotten: an answer asked for before a sign-out never brings the token back.
  let forgotten = 0;
  const listeners = new Set<(signedIn: boolean, before: string | null) => void>();

  async function ask(): Promise<Held | null> {
    // The name is read beside the token, not after it: one round trip, not two.
    const name = nameOf();
    const res = await doFetch(`${workspaceOrigin()}/api/auth/workspace-token`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok)
      throw new RpcError(
        res.status === 429 ? 'refused' : 'failed',
        `Sign-in check ${res.status}`,
        res.status,
      );
    const body = (await res.json()) as {
      token?: unknown;
      kind?: unknown;
      sub?: unknown;
      expiresAt?: unknown;
    };
    if (body.kind !== 'account' || typeof body.token !== 'string' || typeof body.sub !== 'string')
      return null;
    return {
      token: body.token,
      sub: body.sub,
      email: emailOf(body.token),
      name: await name,
      expiresAt: typeof body.expiresAt === 'number' ? body.expiresAt : now() + 5 * 60_000,
    };
  }

  // The token carries no name, the account's session does: read with the same cookies, once per token.
  async function nameOf(): Promise<string | null> {
    try {
      const res = await doFetch(`${workspaceOrigin()}/api/auth/get-session`, {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { user?: { name?: unknown } } | null;
      const name = body?.user?.name;
      return typeof name === 'string' && name.trim() ? name.trim() : null;
    } catch {
      return null;
    }
  }

  async function askNow(): Promise<Held | null> {
    for (;;) {
      const asked = forgotten;
      const next = await ask();
      if (asked !== forgotten) continue;
      // Settled before the token is held: a list loading beside this one is never written, then cleared with the last
      // account's.
      await deps.keepFor?.(next?.sub ?? null);
      if (asked === forgotten) return next;
    }
  }

  async function current(force = false): Promise<Held | null> {
    if (held === undefined) {
      held = await store.get();
      account = held?.sub ?? null;
    }
    if (!force && held && now() < held.expiresAt - RENEW_BEFORE_MS) return held;
    pending ??= askNow()
      .then(async (next) => {
        const was = account;
        account = next?.sub ?? null;
        held = next;
        await store.set(next);
        if (was !== account) for (const listen of listeners) listen(Boolean(next), was);
        return next;
      })
      .finally(() => {
        pending = null;
      });
    return pending;
  }

  return {
    /** The token, or null when nobody is signed in. */
    token: async (force = false) => (await current(force))?.token ?? null,
    /** The token, or a `signed_out` failure. */
    require: async (force = false) => {
      const token = (await current(force))?.token;
      if (!token) throw new RpcError('signed_out', 'Sign in to liveworkspace');
      return token;
    },
    session: async (force = false): Promise<Session> => {
      const h = await current(force);
      return h
        ? {
            signedIn: true,
            sub: h.sub,
            email: h.email,
            name: h.name ?? null,
            teams: teamsOfToken(h.token),
          }
        : { signedIn: false };
    },
    /** Forget the token: the next call asks again (a 401 from an API, or the person signed out). */
    forget: async () => {
      forgotten += 1;
      held = null;
      await store.set(null);
    },
    /** Told when who is signed in changes, with whoever was before (null for nobody). */
    onChange: (listen: (signedIn: boolean, before: string | null) => void) => {
      listeners.add(listen);
      return () => listeners.delete(listen);
    },
  };
}

export type Auth = ReturnType<typeof createAuth>;
