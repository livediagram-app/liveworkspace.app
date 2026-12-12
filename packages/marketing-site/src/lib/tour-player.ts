// Whether a tour's player is open on the page (liveworkspace/docs/specs/006-media/tours.md "The player", "The
// connection is the player's"). Every video on a page streams from liveworkspace.app over one connection, and a
// video holding its file keeps its share of it even paused, so while a player is open the page's other videos (the
// apps section's previews) let their files go, and the player's request is never left waiting behind them (Work
// Tracker 1761). No imports but React's hook, so a preview can read it without loading the player.

import { useSyncExternalStore } from 'react';

let open = 0;
const listeners = new Set<() => void>();

function changed() {
  for (const listener of listeners) listener();
}

/** Marks a player open until the returned function is called (once; a second call does nothing). */
export function holdTourPlayer(): () => void {
  open += 1;
  changed();
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    open -= 1;
    changed();
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const isOpen = () => open > 0;
const never = () => false;

/** True while any tour's player is open on the page; false while the page is drawn on the server. */
export function useTourPlayerOpen(): boolean {
  return useSyncExternalStore(subscribe, isOpen, never);
}
