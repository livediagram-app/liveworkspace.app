// A finger's tap that opens something on its pointerup (a card, a reader, a sheet) is followed by the click the
// browser sends for that tap, a moment later, at the same point. By then the opened thing is drawn under the finger, so
// the click presses whatever it put there: a card's Add a description started typing and raised the keyboard
// (liveplanner QA 2026-12-11), a Room Sign's reader took the tap as Walk In. A mouse's click goes to the element
// both the press and the release were on, never to a surface drawn in between, so only a finger needs this.
//
// So an opener that runs on a touch pointerup calls `swallowTapClick(e)` first: the next click within a moment is
// stopped before anything sees it. Other pointers are left alone. A tap that sends no click (a touchstart that was
// prevented) leaves nothing armed past CLICK_AFTER_TAP_MS, so a later real tap is never eaten.

/** How long after the lift the tap's own click is waited for. Browsers send it at once after touchend. */
export const CLICK_AFTER_TAP_MS = 400;

/** Swallows the click that follows this touch lift; does nothing for a mouse or pen. Answers a disarm. */
export function swallowTapClick(e: { pointerType?: string }): () => void {
  if (e.pointerType !== 'touch' || typeof window === 'undefined') return () => {};
  const swallow = (ev: MouseEvent) => {
    ev.preventDefault();
    ev.stopPropagation();
    done();
  };
  const timer = setTimeout(() => done(), CLICK_AFTER_TAP_MS);
  function done() {
    clearTimeout(timer);
    window.removeEventListener('click', swallow, true);
  }
  window.addEventListener('click', swallow, true);
  return done;
}
