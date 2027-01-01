// Home's heading line (liveworkspace/docs/specs/004-index/one-explorer.md "Edit layout", Work Tracker 2197): with the
// hero hidden, Home has an ordinary page header, and Edit Layout stands on its line rather than on a row of its own
// under it. The header registers the slot as it mounts and the bar draws itself into it. One Home is on a page at a time.
import { useLayoutEffect, useRef, useState } from 'react';

let slot: HTMLElement | null = null;
const listeners = new Set<(el: HTMLElement | null) => void>();

/** The page header's ref callback for its slot. */
export function registerHomeLayoutSlot(el: HTMLElement | null): void {
  if (el === slot) return;
  slot = el;
  for (const tell of listeners) tell(el);
}

/** The heading line's slot now; null while Home has no heading (the hero shows). */
export const homeLayoutSlot = (): HTMLElement | null => slot;

/** The slot, followed from before the first paint, so the bar never shows in a row it then leaves. */
export function useHomeLayoutSlot(): HTMLElement | null {
  const [el, setEl] = useState(homeLayoutSlot);
  const drawn = useRef(el);
  useLayoutEffect(() => {
    // Only where it changed since the first draw: a set that changes nothing still costs the dashboard a draw on load.
    if (slot !== drawn.current) setEl(slot);
    listeners.add(setEl);
    return () => {
      listeners.delete(setEl);
    };
  }, []);
  return el;
}
