// The Explorer opened from an app in a browser liveworkspace.app doesn't know (liveworkspace/docs/specs/003-accounts/
// accounts.md "Opening the Explorer without the cookie"): before a new guest is made, the page goes to that app, whose
// own page proves the guest it still holds to the accounts site, and comes back to `/explorer`. Where the page was
// stays in this tab's storage, never in an address, and the app is asked once per opening, so nothing ever loops.

import { isSameSitePath } from '@liveworkspace/auth-client/return-path';
import type { AppName } from '@liveworkspace/sites';
import { arrival } from './host';
import { appOrigin } from './page-app';

export const ASK_KEY = 'lw-guest-ask';
/** The app's own page that proves its guest (@liveworkspace/auth-client app-auth `GET /api/auth/explorer`). */
export const APP_GUEST_PATH = '/api/auth/explorer';
// A round trip that took longer never came back; the next opening may ask again.
export const ASK_MS = 2 * 60_000;

// `back`: already returned to `to`, so this load only has to forget the note.
type Note = { at: number; to: string; back?: true };

function readNote(now: number): Note | null {
  try {
    const note = JSON.parse(sessionStorage.getItem(ASK_KEY) ?? 'null') as Partial<Note> | null;
    if (typeof note?.at !== 'number' || now - note.at > ASK_MS) return null;
    return isExplorerPath(note.to) ? { at: note.at, to: note.to, back: note.back } : null;
  } catch {
    return null;
  }
}

/** False when this tab can't keep it: then no app is asked, since the page couldn't tell it had been. */
function writeNote(note: Note | null): boolean {
  try {
    if (!note) {
      sessionStorage.removeItem(ASK_KEY);
      return true;
    }
    const text = JSON.stringify(note);
    sessionStorage.setItem(ASK_KEY, text);
    return sessionStorage.getItem(ASK_KEY) === text;
  } catch {
    return false;
  }
}

const isExplorerPath = (path: unknown): path is string =>
  isSameSitePath(path) && /^\/explorer(?:[/?#]|$)/.test(path);

function inFrame(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

const here = () => `${location.pathname}${location.search}${location.hash}`;
const beforeHash = (path: string) => path.split('#', 1)[0];
const go = (href: string) => location.replace(href);

export type Opening =
  // The page is leaving for the address it was first opened at.
  | { leaving: true }
  // `ask`: the app to ask when liveworkspace.app knows nobody, or null to make a guest as ever.
  | { leaving: false; ask: AppName | null };

/** How this page load starts: back from an app, or opened afresh, from an app or none. */
export function explorerOpening(leave: (href: string) => void = go, now = Date.now()): Opening {
  if (typeof location === 'undefined' || !isExplorerPath(location.pathname) || inFrame())
    return { leaving: false, ask: null };
  const note = readNote(now);
  const elsewhere = note && !note.back && note.to !== here();
  // Only the part after # differs: going there would load nothing, and the page would wait for good.
  if (elsewhere && beforeHash(note.to) === beforeHash(here()))
    history.replaceState(history.state, '', note.to);
  else if (elsewhere && writeNote({ ...note, back: true })) {
    leave(note.to);
    return { leaving: true };
  }
  writeNote(null);
  return { leaving: false, ask: note ? null : arrival(location.search, document.referrer).app };
}

/** Goes to ask `app` for its guest, in place of this page; false when it can't. */
export function askAppGuest(
  app: AppName,
  leave: (href: string) => void = go,
  now = Date.now(),
): boolean {
  if (!writeNote({ at: now, to: here() })) return false;
  leave(`${appOrigin(app)}${APP_GUEST_PATH}`);
  return true;
}
