'use client';

// The page's painted appearance, live (docs/specs/004-interface-design/appearance.md): the `dark` class on <html> is
// what every app's Appearance store paints, so watching it hears an explicit pick and a System appearance the OS flips
// at sunset alike, from code that has no store of its own to subscribe to (Work Tracker 1942). A value read once from
// the class, in a render the React Compiler memoises, stays in the old appearance until a reload; this re-renders.
import { useSyncExternalStore } from 'react';

export type HostAppearance = 'light' | 'dark';

/** The appearance the page is painted in now. Light where there is no document (the server). */
export const hostAppearanceNow = (): HostAppearance =>
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
    ? 'dark'
    : 'light';

/** Calls `onChange` whenever <html>'s class list changes; the snapshot decides whether the appearance did. */
export function subscribeHostAppearance(onChange: () => void): () => void {
  if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return () => {};
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

const serverAppearance = (): HostAppearance => 'light';

/** The page's appearance, re-rendering the caller when it flips. */
export function useHostAppearance(): HostAppearance {
  return useSyncExternalStore(subscribeHostAppearance, hostAppearanceNow, serverAppearance);
}
