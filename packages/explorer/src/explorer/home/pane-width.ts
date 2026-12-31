// How wide a dashboard is drawn, which sets its look (one-explorer.md "Home's layout"): the pane's own width, never the
// window's.

import { useLayoutEffect, useRef, useState } from 'react';

/** A pane's own width as laid out (0 until it is), kept as it resizes. The element may go and come back (Home with
 *  nothing on it draws its empty state in the dashboard's place): each one mounted is measured and watched. */
export function usePaneWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  const watched = useRef<{ el: T | null; stop: () => void }>({ el: null, stop: () => {} });
  // oxlint-disable-next-line react/exhaustive-deps -- every commit, as nothing else says the element changed; the same one costs a comparison and sets nothing
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === watched.current.el) return;
    watched.current.stop();
    watched.current = { el, stop: () => {} };
    if (!el) return;
    setWidth(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const w = entry?.contentRect.width ?? 0;
      setWidth((had) => (Math.abs(had - w) < 1 ? had : w));
    });
    observer.observe(el);
    watched.current.stop = () => observer.disconnect();
  });
  useLayoutEffect(
    () => () => {
      watched.current.stop();
      watched.current = { el: null, stop: () => {} };
    },
    [],
  );
  return { ref, width };
}
