// A page's label and title bar step out of the palette tray's way (docs/specs/007-editor/toolbar-layout.md "Messages
// sit just under the strip"): the tray sits just under the strip, where a page framed below the strip has its label and
// title bar, so a mode's message ("Click to drop or drag to draw Square") covered the label and left its ends peeking
// out. While a tray shows, each card it covers wears UNDER_TRAY_ATTR (TITLE_BAR_CARD_CLASS fades it and lets presses
// through to the tray); the rest stay. Placed as the tray comes and goes, and while the view pans or zooms under it.
import { canvasGestureNow, subscribeCanvasGesture } from './canvas-gesture';

export const UNDER_TRAY_ATTR = 'data-under-palette-tray';
const PAGE_CHROME = '[data-page-label], [data-page-title-bar]';
const TRAY = '[data-palette-tray]';
// Frames the cards keep being placed after the last cause (an easing view settling).
const TRAILING_FRAMES = 3;

type Box = { left: number; right: number; top: number; bottom: number };

/** Whether a card's box is under any tray's (with a couple of px of slack, so a card just touching it goes too). */
export function underAny(card: Box, trays: readonly Box[]): boolean {
  return trays.some(
    (t) =>
      card.bottom > t.top - 2 &&
      card.top < t.bottom + 2 &&
      card.right > t.left &&
      card.left < t.right,
  );
}

function shownTrays(): DOMRect[] {
  return [...document.querySelectorAll<HTMLElement>(TRAY)]
    .map((t) => t.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0);
}

/** Marks the page cards under a tray now, and unmarks the rest. */
export function placeTrayClearance(): void {
  const trays = shownTrays();
  for (const card of document.querySelectorAll<HTMLElement>(PAGE_CHROME)) {
    const under = trays.length > 0 && underAny(card.getBoundingClientRect(), trays);
    if (card.hasAttribute(UNDER_TRAY_ATTR) !== under) card.toggleAttribute(UNDER_TRAY_ATTR, under);
  }
}

let users = 0;
let stop: (() => void) | null = null;

function start(): () => void {
  let raf = 0;
  let trailing = 0;
  const tick = () => {
    raf = 0;
    placeTrayClearance();
    const gesture = canvasGestureNow();
    const moving = gesture === 'pan' || gesture === 'zoom';
    if (moving || trailing > 0) {
      if (!moving) trailing -= 1;
      raf = requestAnimationFrame(tick);
    }
  };
  const schedule = () => {
    trailing = TRAILING_FRAMES;
    if (!raf) raf = requestAnimationFrame(tick);
  };
  window.addEventListener('resize', schedule);
  window.addEventListener('wheel', schedule, { passive: true });
  window.addEventListener('keyup', schedule);
  const unsubscribe = subscribeCanvasGesture(schedule);
  schedule();
  return () => {
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('wheel', schedule);
    window.removeEventListener('keyup', schedule);
    unsubscribe();
  };
}

/** A tray on screen: follows the view until the last tray goes, then gives every card back. */
export function holdTrayClearance(): () => void {
  users += 1;
  if (users === 1) stop = start();
  else requestAnimationFrame(placeTrayClearance);
  return () => {
    users -= 1;
    if (users > 0) {
      // Another tray still shows: place again once this one has left the page.
      requestAnimationFrame(placeTrayClearance);
      return;
    }
    stop?.();
    stop = null;
    for (const card of document.querySelectorAll<HTMLElement>(`[${UNDER_TRAY_ATTR}]`))
      card.removeAttribute(UNDER_TRAY_ATTR);
  };
}
