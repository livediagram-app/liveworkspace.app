/** The most frames to wait for: about a second. A field that stays keeps its focus, so what follows leaves it alone. */
const MOST_FRAMES = 60;

/**
 * Calls `then` on the first frame that finds `el` gone from the page. A field ended after its save answers leaves when
 * React next renders, which on a busy page is later than the next frame: looked at on that frame alone, the field still
 * held focus, so focus was never handed on and fell to the page as the field left.
 */
export function onceGone(el: Element, then: () => void): void {
  let left = MOST_FRAMES;
  const look = () => {
    if (el.isConnected && left > 0) {
      left -= 1;
      requestAnimationFrame(look);
    } else then();
  };
  requestAnimationFrame(look);
}
