// The space's tab bar's right end, on a wide screen (liveworkspace/docs/specs/004-index/one-explorer.md "The toolbar"):
// the list's controls (layout switch, Help, Create) move up into it, beside the tabs, rather than standing on a row of
// their own under them. The tab bar registers its slot; the pane header puts its controls there while one is mounted and
// the screen is at least `lg`. One tab bar is on a page at a time.
import { useSyncExternalStore } from 'react';

let slot: HTMLElement | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** The tab bar's ref callback for its slot. */
export function registerControlsSlot(el: HTMLElement | null): void {
  if (el === slot) return;
  slot = el;
  notify();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const WIDE_QUERY = '(min-width: 1024px)';

function subscribeWide(listener: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

/** Whether the screen is wide enough for the tab bar's slot (`lg`), whether or not the tab bar has drawn it yet. */
export function useControlsSlotWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => (typeof window !== 'undefined' && window.matchMedia?.(WIDE_QUERY).matches) || false,
    () => false,
  );
}

/** The slot to put the controls in: the tab bar's, on a wide screen; else null (they stay on their own row). */
export function useControlsSlot(): HTMLElement | null {
  const el = useSyncExternalStore(
    subscribe,
    () => slot,
    () => null,
  );
  return useControlsSlotWide() ? el : null;
}
