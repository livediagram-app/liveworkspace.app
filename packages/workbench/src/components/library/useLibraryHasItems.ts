'use client';

import { useEffect } from 'react';
import { useLibrary } from './LibraryProvider';

// Whether the palette offers its Library (liveworkspace/docs/specs/006-media/libraries.md "Only when something is
// saved", Work Tracker 1920): only once it holds an item this app can place, the person's own or one of their teams'
// (livediagram's own shape libraries count, as they are Personal items). An empty Library can do nothing, so its
// entry would only be clutter; Save to Library, on the selection's toolbar, is how the first item gets in.
//
// So the list loads with the palette rather than when the Library first opens: one ask per editor session. Until it
// answers nothing is offered, so the entry never shows and then goes. A save, a rename or a delete asks again (the
// provider reloads after each), so the entry comes and goes with no reload of the page. A teammate's save reaches this
// person when they come back to the window (a focus or the tab shown again), at most once a REFRESH_GAP_MS: the
// Library has no live channel, and asking on every focus would be a request per alt-tab.

export const REFRESH_GAP_MS = 30_000;

/** True when the Library holds an item this app can place. False in an editor without the Library. */
export function useLibraryHasItems(): boolean {
  const library = useLibrary();
  const ensureLoaded = library?.ensureLoaded;
  const reload = library?.reload;
  useEffect(() => ensureLoaded?.(), [ensureLoaded]);
  useEffect(() => {
    if (!reload) return;
    let last = Date.now();
    const back = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - last < REFRESH_GAP_MS) return;
      last = now;
      reload();
    };
    window.addEventListener('focus', back);
    document.addEventListener('visibilitychange', back);
    return () => {
      window.removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', back);
    };
  }, [reload]);
  return !!library && library.state.items.length > 0;
}
