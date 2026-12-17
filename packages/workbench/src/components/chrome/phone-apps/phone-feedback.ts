// Send Feedback's way into the phone's Apps drawer (liveworkspace/docs/specs/011-workbench/phone-apps-drawer.md "The
// Apps drawer"): a phone's tab bar leaves the footer's smiley out, so the footer's Send Feedback (@liveworkspace/feedback,
// which builds on this package and so can't be imported by it) hands the drawer its opener here while it is mounted.
// The drawer offers a Feedback tile only while one is, so no app without Send Feedback shows a dead tile.
import { useSyncExternalStore } from 'react';

let opener: (() => void) | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Hands the drawer Send Feedback's opener; the returned function takes it back. */
export function registerPhoneFeedback(open: () => void): () => void {
  opener = open;
  notify();
  return () => {
    if (opener !== open) return;
    opener = null;
    notify();
  };
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Send Feedback's opener while the footer's is mounted, else null. */
export function usePhoneFeedback(): (() => void) | null {
  return useSyncExternalStore(
    subscribe,
    () => opener,
    () => null,
  );
}
