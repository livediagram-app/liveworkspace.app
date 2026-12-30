import { useEffect, useState, type RefObject } from 'react';

const REDUCE = '(prefers-reduced-motion: reduce)';

// Whether a looping mark should be moving now: `enabled`, on the screen, in a tab that is shown, and with reduced
// motion off. Each of the four is watched, so the loop stops the moment the reader scrolls past it, switches tab or
// turns reduced motion on, and starts again when they come back. Where IntersectionObserver is missing the element
// counts as on screen, so the other three still hold.
export function useWhileSeen(ref: RefObject<Element | null>, enabled: boolean): boolean {
  const [onScreen, setOnScreen] = useState(false);
  const [shown, setShown] = useState(true);
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    if (!enabled) return;
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      setOnScreen(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      const last = entries.at(-1);
      if (last) setOnScreen(last.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const update = () => setShown(document.visibilityState !== 'hidden');
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !window.matchMedia) return;
    const query = window.matchMedia(REDUCE);
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, [enabled]);

  return enabled && onScreen && shown && !reduced;
}
