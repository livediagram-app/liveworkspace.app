import { useSyncExternalStore } from 'react';
import { createListeners } from './listeners';

// Shared "a modal dialog is open" flag for the editor's WINDOW-level
// listeners (keyboard shortcuts, paste). The shortcut hooks bail for
// text inputs, but a dialog's buttons / toggles / focus-trapped panel
// are none of those — so with a modal up, pressing `R` dropped a
// rectangle on the canvas behind it, Backspace deleted the selected
// element, and Cmd+V pasted. Stopping propagation at the dialog panel
// isn't reliable across the portal boundary, so the dialogs count
// themselves in here and the global listeners consult the count.
//
// The guided tours read it too, through the hook below (docs/specs/007-editor/editor-tour.md "Dialogs come
// first"): an offer waits while any dialog is open, and a running tour steps aside while one opens over it.
//
// A counter (not a boolean) because dialogs can stack (a confirm on
// top of Settings). Module-level for the same reason as the telemetry
// buffer: one editor document per page, and threading a context through
// every window-listener hook adds plumbing without adding safety.

let openModals = 0;
// Panels standing over the dimmed page (PopoverScrim: the Explorer). Kept apart from the dialogs: a tour does not
// step aside for one, but no key reaches the page behind it.
let scrims = 0;
const listeners = createListeners();

export function modalOpened(): void {
  openModals++;
  listeners.notify();
}

export function modalClosed(): void {
  if (openModals === 0) return;
  openModals--;
  listeners.notify();
}

// Whether something stands over the page, so its window listeners stand down: a dialog, or a panel over the dimmed page.
export function anyModalOpen(): boolean {
  return openModals > 0 || scrims > 0;
}

// One panel over the dimmed page, from when it shows until the returned call.
export function pageDimmed(): () => void {
  scrims++;
  let shown = true;
  return () => {
    if (shown) scrims--;
    shown = false;
  };
}

// Whether a key belongs to what stands over the page rather than to the page: every key while a dialog is open; all
// but the search chords (Cmd/Ctrl+K, Cmd/Ctrl+.) over a dimmed page, since search opens above the panel.
export function modalOwnsKey(e: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey'>): boolean {
  if (openModals > 0) return true;
  if (scrims === 0) return false;
  return !((e.metaKey || e.ctrlKey) && (e.key === '.' || e.key.toLowerCase() === 'k'));
}

// How many modal dialogs are open now (stacked ones each count).
export function openModalCount(): number {
  return openModals;
}

// The count, re-rendering as dialogs open and close.
export function useOpenModalCount(): number {
  return useSyncExternalStore(listeners.subscribe, openModalCount, () => 0);
}
