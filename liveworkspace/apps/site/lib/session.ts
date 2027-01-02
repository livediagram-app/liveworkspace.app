'use client';

import { useSyncExternalStore } from 'react';
import { accountColourOf, accountPictureOf } from '@liveworkspace/auth-client/account-name';
import { tellExtension } from '@liveworkspace/auth-client/extension-sign-out';
import { forgetPushDevice, sessionPushRemover } from '@liveworkspace/auth-client/push-sign-out';
import { onProfileSaved } from '@liveworkspace/settings-ui/profile-events';
import { call, displayName, fullNameOf, timeZoneHeader } from './accounts';
import { pageApp } from './explorer/page-app';

// Who is signed in to liveworkspace.app, asked of the accounts API once per page however many parts
// of the page want to know (the header's account control, the home page's hero). The site is
// static, so this is the one way a page learns it.
// `colour`: the profile's presence colour (the accounts Worker adds it to `/get-session`'s user), null for Automatic.
export type Session =
  | { state: 'checking' }
  | { state: 'out' }
  | {
      state: 'in';
      name: string;
      fullName: string | null;
      colour: string | null;
      // The account's own Google picture (Better Auth's `user.image`), null with none
      // (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures").
      picture: string | null;
      // For Settings' Profile header: the account's address and when it was made (ISO), where the answer had them.
      email?: string | null;
      // The account's id, for Settings' Delete Account (Work Tracker 1758), where the answer had it.
      id?: string | null;
      joined?: string | null;
    };

const textOf = (value: unknown) =>
  typeof value === 'string' && value.trim() ? value.trim() : null;

/** The waits before `/get-session` is asked again when no answer came (offline, or the accounts service failing). */
export const SESSION_RETRY_MS = [1_000, 4_000];

let current: Session = { state: 'checking' };
let asked = false;
const listeners = new Set<() => void>();

function set(next: Session) {
  current = next;
  for (const listener of listeners) listener();
}

function ask() {
  if (asked) return;
  asked = true;
  // A display name saved in Settings › Profile on this page repaints the avatar's initials at once, as the editors'
  // discs do (accounts.md "The avatar's name"); the next page's `/get-session` carries it anyway.
  onProfileSaved((saved) => {
    if (current.state !== 'in' || saved.patch.name === undefined || !saved.name) return;
    const fullName = saved.name === current.name ? null : saved.name;
    if (fullName !== current.fullName) set({ ...current, fullName });
  });
  // The Explorer on an app's own address: liveworkspace.app's session isn't this page's to read, the app's is
  // (components/explorer/AppAccountControl.tsx). The sign-in pages served there read theirs through lib/accounts.ts.
  if (pageApp() && /^\/explorer(?:[/.]|$)/.test(window.location.pathname)) return;
  readSession(0);
}

// No answer is not "signed out": it is asked again after each of SESSION_RETRY_MS, still checking. Past those the page
// reads as signed out, so nothing waits for good, and asks once more when the connection or the reader comes back.
function readSession(tries: number) {
  void call('/get-session', undefined, timeZoneHeader()).then((result) => {
    if (!result.ok && (result.status === 0 || result.status >= 500)) {
      const wait = SESSION_RETRY_MS[tries];
      if (wait !== undefined) {
        setTimeout(() => readSession(tries + 1), wait);
        return;
      }
      if (current.state === 'checking') set({ state: 'out' });
      askOnReturn();
      return;
    }
    const user = result.ok ? result.data.user : null;
    set(
      user && typeof user === 'object'
        ? {
            state: 'in',
            name: displayName(user as Record<string, unknown>),
            fullName: fullNameOf(user as Record<string, unknown>),
            colour: accountColourOf(user),
            picture: accountPictureOf({
              picture: (user as Record<string, unknown>).image as string,
            }),
            email: textOf((user as Record<string, unknown>).email),
            id: textOf((user as Record<string, unknown>).id),
            joined: textOf((user as Record<string, unknown>).createdAt),
          }
        : { state: 'out' },
    );
  });
}

function askOnReturn() {
  const again = () => {
    if (document.visibilityState === 'hidden') return;
    window.removeEventListener('online', again);
    document.removeEventListener('visibilitychange', again);
    readSession(SESSION_RETRY_MS.length);
  };
  window.addEventListener('online', again);
  document.addEventListener('visibilitychange', again);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  ask();
  return () => listeners.delete(listener);
}

const CHECKING: Session = { state: 'checking' };

export function useSession(): Session {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => CHECKING,
  );
}

// A colour just picked in Settings › Profile, so the header's avatar repaints at once rather than at the next
// page's `/get-session`. Nothing changes while no one is known to be signed in.
export function setSessionColour(colour: string | null) {
  if (current.state !== 'in') return;
  const next = accountColourOf({ color: colour });
  if (next !== current.colour) set({ ...current, colour: next });
}

// Ends the liveworkspace session here. Resolves false when the API refused, leaving it as it was. First, while the
// session still holds, this browser's phone notifications on liveworkspace.app are forgotten (push.md "Signing out"). Last, with the session
// ended, the browser extension is told (extension.md "Talking to the sites").
export async function signOut(): Promise<boolean> {
  await forgetPushDevice(sessionPushRemover());
  const result = await call('/sign-out', {});
  if (result.ok) {
    await tellExtension();
    set({ state: 'out' });
  }
  return result.ok;
}
