'use client';

// The editors' panel header's slot for New <Kind>, Open Explorer and Edit Widgets (liveworkspace/docs/specs/004-index/
// one-explorer.md "The editors' panel: a mini dashboard"): each editor draws the popover's header itself (its
// MovablePanel), so it puts this slot among its header actions and the panel's dashboard portals its controls into it,
// as a space's Dashboard puts Edit Layout in the tab bar (explorer/space-tabs/controls-slot.ts). One panel is open at a
// time. With no slot drawn, the dashboard keeps the controls on a row of its own.

import { useSyncExternalStore } from 'react';

let slot: HTMLElement | null = null;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((l) => l());

// Held while drawn; a slot that leaves clears it only while it is still the one held.
function hold(el: HTMLElement | null): (() => void) | undefined {
  if (!el) return undefined;
  slot = el;
  notify();
  return () => {
    if (slot !== el) return;
    slot = null;
    notify();
  };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The slot the panel's header holds, or null when no editor drew one. */
export function usePanelHeaderSlot(): HTMLElement | null {
  return useSyncExternalStore(
    subscribe,
    () => slot,
    () => null,
  );
}

/** Put among the Explorer panel's header actions, before its ⋯ menu: New <Kind>, Open Explorer and Edit Widgets stand here. */
export function ExplorerPanelHeaderSlot() {
  return (
    <span ref={hold} data-explorer-panel-header-slot="" className="flex min-w-0 items-center" />
  );
}
