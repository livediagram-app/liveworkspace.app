// Whether the open document's last save failed and is waiting on its retry (docs/specs/007-editor/load-recovery.md
// "A failing save stays on screen" and "Leaving with unsaved changes asks first"). The autosave writes it; the
// failing-save banner and the leave prompt read it. A module store, as the page has one open document, so neither
// reader needs it threaded through the canvas's props.
import { useSyncExternalStore } from 'react';

let failing = false;
// The slide deck's own save (deck-save-queue.ts), beside the tabs': the banner says either's trouble, and neither's
// success may take down the other's. Why it is unsaved (`tooLarge` and `refused` wait for an edit, not a retry), or null.
type DeckTrouble = 'failing' | 'lapsed' | 'tooLarge' | 'forbidden' | 'refused';
let deck: DeckTrouble | null = null;
const listeners = new Set<() => void>();

/** Note why the deck's last save is still unsaved, or null once one has landed. */
export function noteDeckSave(next: DeckTrouble | null): void {
  if (next === deck) return;
  deck = next;
  for (const l of listeners) l();
}

/** Forget a refused deck: another document is open, or none. One waiting on its retry still goes. */
export function forgetDeckRefusal(): void {
  if (deck !== 'failing' && deck !== 'lapsed') noteDeckSave(null);
}

/** True while the deck on screen is not the stored one: a save waits to go again, or was refused. */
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
// retried, so not the banner's "Retrying", but its changes are as unsaved: leaving asks first all the same, and the
// banner says so until a save lands.
let tooLarge = false;

/** Note whether the last save was refused as too large (true) or a save has since landed (false). */
export function noteTabTooLarge(next: boolean): void {
  if (next === tooLarge) return;
  tooLarge = next;
  for (const l of listeners) l();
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

// Saving refused for good (the person may no longer edit): the autosave has stopped, so nothing made since is kept.
let forbidden = false;

/** Note whether the server refused this person's saves (true); false for another document. */
export function noteSaveForbidden(next: boolean): void {
  if (next === forbidden) return;
  forbidden = next;
  for (const l of listeners) l();
}

/** Changes the server refused and no retry will send (load-recovery.md "A refused save stays on screen"). */
export type SaveRefusal = 'forbidden' | 'tab-too-large' | 'deck-too-large' | 'deck';

const saveRefusal = (): SaveRefusal | null => {
  if (forbidden || deck === 'forbidden') return 'forbidden';
  if (tooLarge) return 'tab-too-large';
  if (deck === 'tooLarge') return 'deck-too-large';
  return deck === 'refused' ? 'deck' : null;
};

/** Why the last save was refused, or null, re-rendering when it changes. */
export const useSaveRefusal = (): SaveRefusal | null =>
  useSyncExternalStore(subscribe, saveRefusal, () => null);
