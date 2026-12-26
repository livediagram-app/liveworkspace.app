// Whether the open document's last save failed and is waiting on its retry (docs/specs/007-editor/load-recovery.md
// "A failing save stays on screen" and "Leaving with unsaved changes asks first"). The autosave writes it; the
// failing-save banner and the leave prompt read it. A module store, as the page has one open document, so neither
// reader needs it threaded through the canvas's props.
import { useSyncExternalStore } from 'react';

let failing = false;
// The slide deck's own save (deck-save-queue.ts), beside the tabs': the banner says either's trouble, and neither's
// success may take down the other's. Why it waits to go again, or null.
let deck: 'failing' | 'lapsed' | null = null;
const listeners = new Set<() => void>();

/** Note why the deck's last save waits to go again, or null once it has landed. */
export function noteDeckSave(next: 'failing' | 'lapsed' | null): void {
  if (next === deck) return;
  deck = next;
  for (const l of listeners) l();
}

/** True while a deck save waits to go again. */
export const isDeckSaveWaiting = (): boolean => deck !== null;

/** Note whether the last save failed (true) or landed (false). */
export function noteSaveFailing(next: boolean): void {
  if (next === failing) return;
  failing = next;
  for (const l of listeners) l();
}

/** True while the last save failed and has not yet been retried successfully. */
export const isSaveFailing = (): boolean => failing || deck === 'failing';

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** isSaveFailing, re-rendering when it changes. */
export const useSaveFailing = (): boolean =>
  useSyncExternalStore(subscribe, isSaveFailing, () => false);

// A tab over the server's row cap (docs/specs/006-document/per-tab-storage.md "A tab too big to save says so"): not
// retried, so not the banner's "Retrying", but its changes are as unsaved, so leaving asks first all the same.
let tooLarge = false;

/** Note whether the last save was refused as too large (true) or a save has since landed (false). */
export function noteTabTooLarge(next: boolean): void {
  tooLarge = next;
}

/** True while the last save was refused as too large. */
export const isTabTooLarge = (): boolean => tooLarge;

// A save refused for a lapsed sign-in (per-tab-storage.md "An unauthenticated save names the sign-in"): retried as a
// failed one is, and shown by the banner's own words (the way out is to sign in again), so not `failing`.
let signInLapsed = false;

/** Note whether the last save was refused as unauthenticated (true) or a save has since landed (false). */
export function noteSignInLapsed(next: boolean): void {
  if (next === signInLapsed) return;
  signInLapsed = next;
  for (const l of listeners) l();
}

/** True while the last save was refused as unauthenticated. */
export const isSignInLapsed = (): boolean => signInLapsed || deck === 'lapsed';

/** isSignInLapsed, re-rendering when it changes. */
export const useSignInLapsed = (): boolean =>
  useSyncExternalStore(subscribe, isSignInLapsed, () => false);
