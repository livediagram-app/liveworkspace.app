// The photo page whose crop or Free Transform box is open, or null: its title bar steps away while the
// box is open (docs/specs/031-photo/photo-pages.md "Opening and closing"). A slot of its own, no tool
// code, so the canvas's page chrome can read it without loading the photo tools.
import { useSyncExternalStore } from 'react';

let open: string | null = null;
const listeners = new Set<() => void>();

export function setPhotoBoxOpen(pageId: string | null): void {
  if (open === pageId) return;
  open = pageId;
  for (const fn of listeners) fn();
}

export const photoBoxOpen = (): string | null => open;

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export function usePhotoBoxOpen(): string | null {
  return useSyncExternalStore(subscribe, photoBoxOpen, () => null);
}
