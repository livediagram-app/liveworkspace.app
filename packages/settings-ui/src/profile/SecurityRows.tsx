'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Chip, GithubMarkIcon, usePageRestore } from '@liveworkspace/ui';
import { DAY_LONG_MONTH, DAY_MONTH } from '@liveworkspace/ui/date-format';
import { SETTINGS_ROW_BUTTON, SettingsRowShell } from '../SettingsRowShell';
import { Callout } from '@liveworkspace/ui/callout';
import {
  GITHUB_SAME_EMAIL,
  isSignInProvider,
  signInRefusal,
  type SignInProvider,
} from '@liveworkspace/sites/sign-in-refusals';

// The Profile's Sign-in and Security (liveworkspace/docs/specs/010-site/site.md "Settings", "Profile"): how the person signs in and
// where they are signed in, from the accounts Worker: Better Auth's own session endpoints on liveworkspace.app, the
// account API's bearer door (bearer-security.ts) in an editor and an app's Explorer. The host hands them over as
// `AccountSecurity`, and the rows are drawn in place wherever a signed-in account opens Settings.

/** One place the person is signed in. */
export type AccountSession = {
  id: string;
  // What revokes it: the session's token on liveworkspace.app, its id over the bearer door.
  token: string;
  current: boolean;
  userAgent: string | null;
  // ISO times.
  createdAt: string;
  updatedAt: string;
};

/** A provider's way in: connected, connectable, or not offered here. */
export type SignInMethodState = 'connected' | 'available' | 'off';

/** The ways in: an emailed code always; Google and GitHub each connected, connectable, or not offered here. */
export type AccountSignInMethods = { google: SignInMethodState; github: SignInMethodState };

/** What the host's door can do for Sign-in and Security. Each answers null (or false) when refused. */
export type AccountSecurity = {
  sessions: () => Promise<AccountSession[] | null>;
  revokeSession: (token: string) => Promise<boolean>;
  // Signing out of every other session at once, where the host can (else no Sign Out Others).
  revokeOtherSessions?: () => Promise<boolean>;
  signInMethods: () => Promise<AccountSignInMethods | null>;
  // Starts linking Google, or GitHub (the browser leaves for the provider and comes back, refused or not, with
  // `?method=github` beside Settings' own parameter for GitHub, so the refusal is said under its row).
  connectGoogle: () => Promise<boolean>;
  connectGitHub: () => Promise<boolean>;
};

type Load<T> = { state: 'loading' } | { state: 'error' } | { state: 'ready'; data: T };

// The read, `reload` (read again, keeping what shows meanwhile) and `retry` (after a failure: loading again).
function useLoad<T>(read: () => Promise<T | null>): [Load<T>, () => void, () => void] {
  const [load, setLoad] = useState<Load<T>>({ state: 'loading' });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let live = true;
    void read().then(
      (data) => live && setLoad(data === null ? { state: 'error' } : { state: 'ready', data }),
      () => live && setLoad({ state: 'error' }),
    );
    return () => {
      live = false;
    };
  }, [read, turn]);
  const reload = useCallback(() => setTurn((n) => n + 1), []);
  const retry = useCallback(() => {
    setLoad({ state: 'loading' });
    setTurn((n) => n + 1);
  }, []);
  return [load, reload, retry];
}

function TryAgain({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative touch-target ml-2 cursor-pointer font-semibold underline underline-offset-2 hover:no-underline"
    >
      Try Again
    </button>
  );
}

function MethodTile({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-700/70 dark:text-slate-200"
    >
      {children}
    </span>
  );
}

function StatusPill({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <Chip
      className={`px-2 py-0.5 text-[11px] font-semibold ${
        on
          ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/30'
          : 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300'
      }`}
    >
      {children}
    </Chip>
  );
}

const MailGlyph = () => (
  <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.5}>
    <rect x="2.75" y="4.75" width="14.5" height="10.5" rx="2" />
    <path d="m3.5 6 6.5 5 6.5-5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// Google's "G", in its colours: a provider's mark, as a sign-in button shows it.
const GoogleGlyph = () => (
  <svg viewBox="0 0 20 20" className="size-5">
    <path
      fill="#4285F4"
      d="M18.2 10.2c0-.6-.1-1.2-.2-1.7H10v3.3h4.6a4 4 0 0 1-1.7 2.6v2.1h2.8c1.6-1.5 2.5-3.7 2.5-6.3z"
    />
    <path
      fill="#34A853"
      d="M10 18.5c2.3 0 4.2-.8 5.7-2.1l-2.8-2.1c-.8.5-1.7.8-2.9.8-2.2 0-4.1-1.5-4.8-3.5H2.3v2.2A8.5 8.5 0 0 0 10 18.5z"
    />
    <path fill="#FBBC05" d="M5.2 11.6a5 5 0 0 1 0-3.2V6.2H2.3a8.5 8.5 0 0 0 0 7.6z" />
    <path
      fill="#EA4335"
      d="M10 4.9c1.3 0 2.4.4 3.3 1.3l2.5-2.5A8.5 8.5 0 0 0 2.3 6.2l2.9 2.2C5.9 6.4 7.8 4.9 10 4.9z"
    />
  </svg>
);

/** The query parameter a provider's way back to Settings names it by (`?method=github`); none is Google. */
export const SIGN_IN_METHOD_PARAM = 'method';

type ReturnTrip = { provider: SignInProvider; refused: string | null };

/** The way back from a provider with Settings open (`?settings=`): which provider it was (`?method=`) and its refusal,
 *  if any (`?error=<code>`), in the words every screen gives it (`email_does_not_match`: another email address). Read
 *  once and taken off the address, so a reload doesn't say it again. */
function returnTrip(): ReturnTrip | null {
  if (typeof window === 'undefined') return null;
  const url = new URL(window.location.href);
  const code = url.searchParams.get('error');
  const named = url.searchParams.get(SIGN_IN_METHOD_PARAM);
  if ((!code && named === null) || !url.searchParams.has('settings')) return null;
  url.searchParams.delete('error');
  url.searchParams.delete(SIGN_IN_METHOD_PARAM);
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  const provider = isSignInProvider(named) ? named : 'google';
  return { provider, refused: code ? signInRefusal(code, 'link', provider).body : null };
}

/** Google's line while it isn't connected: which Google account signs in, and that Drive can use any. */
export function googleMethodLine(email?: string | null): string {
  return email
    ? `Sign in with one click, using the Google account with this same address, ${email}. Google Drive can use any Google account.`
    : 'Sign in with one click, using the Google account with the same email address as this account. Google Drive can use any Google account.';
}

/** GitHub's line while it isn't connected: which GitHub account signs in. */
export function githubMethodLine(email?: string | null): string {
  return email
    ? `Sign in with one click, using the GitHub account whose verified primary email is ${email}.`
    : GITHUB_SAME_EMAIL;
}

const PROVIDER_ROWS: Record<
  SignInProvider,
  { key: string; label: string; glyph: () => ReactNode; line: (email?: string | null) => string }
> = {
  google: { key: 'signInGoogle', label: 'Google', glyph: GoogleGlyph, line: googleMethodLine },
  github: {
    key: 'signInGitHub',
    label: 'GitHub',
    glyph: () => <GithubMarkIcon size={20} />,
    line: githubMethodLine,
  },
};

/** One provider's row: Connected, or Connect, with what went wrong said under it in place. */
function ProviderRow({
  provider,
  state,
  loading,
  failedToLoad,
  sayLoadError,
  connect,
  refused,
  email,
  retry,
}: {
  provider: SignInProvider;
  state: SignInMethodState | null;
  loading: boolean;
  failedToLoad: boolean;
  // The section's one read failed: said once, under the first row.
  sayLoadError: boolean;
  connect: () => Promise<boolean>;
  refused: string | null;
  email?: string | null;
  retry: () => void;
}) {
  const row = PROVIDER_ROWS[provider];
  const [connecting, setConnecting] = useState(false);
  const [failed, setFailed] = useState(false);
  // Connect stays busy until the browser has gone to the provider (busy-buttons.md); Back into the kept page lets go.
  usePageRestore(() => setConnecting(false));
  const start = async () => {
    setConnecting(true);
    setFailed(false);
    const ok = await connect().catch(() => false);
    if (!ok) {
      setConnecting(false);
      setFailed(true);
    }
  };
  return (
    <SettingsRowShell
      row={{
        key: row.key,
        label: row.label,
        description:
          state === 'connected'
            ? `Connected. Continue with ${row.label} signs you in to this account.`
            : row.line(email),
      }}
      leading={
        <MethodTile>
          <row.glyph />
        </MethodTile>
      }
      control={
        loading ? (
          <span
            aria-busy
            className="h-6 w-20 animate-pulse rounded-full bg-slate-100 motion-reduce:animate-none dark:bg-slate-700"
          />
        ) : state === 'connected' ? (
          <StatusPill on>Connected</StatusPill>
        ) : (
          <Button
            variant="none"
            className={SETTINGS_ROW_BUTTON}
            disabled={failedToLoad}
            busy={connecting}
            aria-label={`Connect ${row.label}`}
            onClick={() => void start()}
          >
            {connecting ? 'Connecting…' : 'Connect'}
          </Button>
        )
      }
    >
      {failedToLoad && sayLoadError ? (
        <Callout
          tone="error"
          role="alert"
          action={{ label: 'Try Again', onSelect: retry }}
          className="mt-2"
        >
          Couldn’t reach your account just now.
        </Callout>
      ) : failed ? (
        <Callout tone="error" role="alert" className="mt-2">
          Couldn’t reach your account just now. Try again in a moment.
        </Callout>
      ) : refused ? (
        <Callout tone="error" role="alert" className="mt-2">
          {refused}
        </Callout>
      ) : null}
    </SettingsRowShell>
  );
}

/** Sign-in Methods: an emailed code to the account's address, Google and GitHub. */
export function SignInMethodsRows({
  security,
  email,
}: {
  security: AccountSecurity;
  email?: string | null;
}) {
  const [load, , retry] = useLoad(security.signInMethods);
  const [trip] = useState(returnTrip);
  const methods = load.state === 'ready' ? load.data : null;
  // With both off, the emailed code is the only way in: nothing to choose, so the section hides itself, heading too
  // (owner, 2026-12-12; SettingsCategoryPane's `data-settings-hide-section`). It shows once either is offered. A
  // provider the deployment doesn't offer, and the account hasn't connected, has no row.
  if (methods && methods.google === 'off' && methods.github === 'off') {
    return <span hidden data-settings-hide-section />;
  }
  const shown = (provider: SignInProvider) => !methods || methods[provider] !== 'off';
  const connect: Record<SignInProvider, () => Promise<boolean>> = {
    google: security.connectGoogle,
    github: security.connectGitHub,
  };
  return (
    <>
      <SettingsRowShell
        row={{
          key: 'signInEmail',
          label: 'Email Code',
          description: email
            ? `A one-time code sent to ${email}. Always on: it is how your address is checked.`
            : 'A one-time code sent to your email. Always on: it is how your address is checked.',
        }}
        leading={
          <MethodTile>
            <MailGlyph />
          </MethodTile>
        }
        control={<StatusPill on>On</StatusPill>}
      />
      {(['google', 'github'] as const).filter(shown).map((provider, index) => (
        <ProviderRow
          key={provider}
          provider={provider}
          state={methods?.[provider] ?? null}
          loading={load.state === 'loading'}
          failedToLoad={load.state === 'error'}
          sayLoadError={index === 0}
          connect={connect[provider]}
          refused={trip?.provider === provider ? trip.refused : null}
          email={email}
          retry={retry}
        />
      ))}
    </>
  );
}

/** A browser and system from a user agent, in words ("Chrome on macOS"). */
export function deviceName(userAgent: string | null): string {
  const ua = userAgent ?? '';
  // On iOS every browser says Safari, and Edge, Firefox and Chrome name themselves EdgiOS, FxiOS and CriOS; Edge on
  // Android is EdgA.
  const browser = /Edg(?:iOS|A)?\//.test(ua)
    ? 'Edge'
    : /(?:Firefox|FxiOS)\//.test(ua)
      ? 'Firefox'
      : /(?:Chrome|CriOS)\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : null;
  const system = /iPhone|iPad/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Mac OS X|Macintosh/.test(ua)
        ? 'macOS'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Linux/.test(ua)
            ? 'Linux'
            : null;
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system ?? 'Unknown device';
}

const isPhone = (ua: string | null) => /iPhone|Android.+Mobile/.test(ua ?? '');

function lastActive(iso: string, now: number): string {
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return '';
  const minutes = Math.round((now - at) / 60_000);
  if (minutes < 2) return 'Active now';
  if (minutes < 60) return `Active ${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Active ${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `Active ${days} day${days === 1 ? '' : 's'} ago`;
  return `Active ${DAY_MONTH.format(at)}`;
}

const LaptopGlyph = () => (
  <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.5}>
    <rect x="4" y="4.5" width="12" height="8.5" rx="1.5" />
    <path d="M2.5 15.5h15" strokeLinecap="round" />
  </svg>
);
const PhoneGlyph = () => (
  <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.5}>
    <rect x="6" y="2.75" width="8" height="14.5" rx="2" />
    <path d="M9 14.5h2" strokeLinecap="round" />
  </svg>
);

function signedInSince(iso: string): string {
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return 'Signed in here';
  return `Signed in here since ${DAY_LONG_MONTH.format(at)}`;
}

/** Your Devices: each session, this device first, signing out of any other. */
export function SessionsRows({ security }: { security: AccountSecurity }) {
  const [load, reload, retry] = useLoad(security.sessions);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // Sessions signed out here, left out at once: the list is read again after, and until that answer came the
  // signed-out row stayed with its Sign Out button live again, so it could be pressed twice. `others` is every
  // session but this one.
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  const [now] = useState(() => Date.now());
  // Where the keyboard was when a Sign Out was pressed. That button is disabled while it works (which drops focus
  // to the page) and then goes with its row, so focus comes back to the next Sign Out here, or to the panel it sits
  // in: never left on the page's body, outside the Settings dialog. A signed-out row's hand-off waits for the commit
  // that takes the row away (handing focus back to the button first, only for the row to go, left it on the body),
  // and runs as a layout effect, in that same commit, so focus never sits on the body for a frame in between.
  const pressed = useRef<{
    scope: HTMLElement | null;
    button: HTMLElement;
    signedOut?: boolean;
  } | null>(null);
  useLayoutEffect(() => {
    const was = pressed.current;
    if (!was || busy !== null) return;
    if (was.signedOut === undefined) return;
    if (was.signedOut && was.button.isConnected) return;
    pressed.current = null;
    const active = document.activeElement;
    // Something else took the keyboard meanwhile: it keeps it.
    if (active && active !== document.body && active !== was.button) return;
    const next = was.button.isConnected
      ? was.button
      : (was.scope?.querySelector<HTMLElement>('[data-session-sign-out]:not([disabled])') ??
        was.scope);
    next?.focus({ preventScroll: true });
  });

  async function act(id: string, run: () => Promise<boolean>, button: HTMLElement) {
    const was: NonNullable<typeof pressed.current> = {
      scope: button.closest<HTMLElement>('[role="dialog"]'),
      button,
    };
    pressed.current = was;
    setBusy(id);
    setFailed(false);
    const ok = await run().catch(() => false);
    was.signedOut = ok;
    setBusy(null);
    if (ok) {
      setGone((was) => new Set(was).add(id));
      reload();
    } else setFailed(true);
  }

  if (load.state !== 'ready') {
    return (
      <SettingsRowShell
        row={{ key: 'sessions', label: 'Your Devices', description: '' }}
        descriptionContent={
          load.state === 'error' ? (
            <span role="alert">
              Couldn’t load your sessions just now.
              <TryAgain onClick={retry} />
            </span>
          ) : (
            <span
              aria-busy
              className="block h-3 w-40 animate-pulse rounded bg-slate-100 motion-reduce:animate-none dark:bg-slate-700"
            />
          )
        }
      />
    );
  }
  const sessions = load.data
    .filter((s) => s.current || !(gone.has(s.id) || gone.has('others')))
    .sort(
      (a, b) =>
        Number(b.current) - Number(a.current) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
  const others = sessions.filter((s) => !s.current).length;
  return (
    <>
      {sessions.map((session) => (
        <SettingsRowShell
          key={session.id}
          row={{
            key: `session-${session.id}`,
            label: deviceName(session.userAgent),
            description: session.current
              ? signedInSince(session.createdAt)
              : lastActive(session.updatedAt, now),
          }}
          leading={
            <MethodTile>{isPhone(session.userAgent) ? <PhoneGlyph /> : <LaptopGlyph />}</MethodTile>
          }
          control={
            session.current ? (
              <StatusPill on>This device</StatusPill>
            ) : (
              <Button
                variant="none"
                className={SETTINGS_ROW_BUTTON}
                busy={busy !== null}
                aria-label={`Sign out of ${deviceName(session.userAgent)}`}
                data-session-sign-out=""
                onClick={(e) =>
                  void act(session.id, () => security.revokeSession(session.token), e.currentTarget)
                }
              >
                {busy === session.id ? 'Signing out…' : 'Sign Out'}
              </Button>
            )
          }
        />
      ))}
      {others > 0 && security.revokeOtherSessions ? (
        <SettingsRowShell
          row={{
            key: 'sessionsOthers',
            label: 'Sign Out Everywhere Else',
            description: `Ends ${others === 1 ? 'the other session' : `all ${others} other sessions`}. This device stays signed in.`,
          }}
          control={
            <Button
              variant="none"
              className={SETTINGS_ROW_BUTTON}
              busy={busy !== null}
              data-session-sign-out=""
              onClick={(e) => void act('others', security.revokeOtherSessions!, e.currentTarget)}
            >
              {busy === 'others' ? 'Signing out…' : 'Sign Out Others'}
            </Button>
          }
        >
          {failed ? (
            <Callout tone="error" role="alert" className="mt-2">
              Couldn’t sign that session out. Try again in a moment.
            </Callout>
          ) : null}
        </SettingsRowShell>
      ) : failed ? (
        <Callout tone="error" role="alert" className="mx-4 mt-2 mb-3">
          Couldn’t sign that session out. Try again in a moment.
        </Callout>
      ) : null}
    </>
  );
}
