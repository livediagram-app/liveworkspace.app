// Bring Focus on a plan (docs/specs/012-collaboration/bring-focus.md): where a press points and where taking it lands
// you, in the space a plan's view is in (lib/plan-view.ts). On a Board, Sheet, Dashboard or Form tab that is the
// page's content, in its layout px; on a tab nothing covers, the canvas. Whether a view is already looking at a point,
// and what the presser is told, are the workbench's (lib/focus-audience.ts), shared with livediagram.
import type { FocusPressOutcome } from '@liveworkspace/workbench/lib/focus-audience';

/** A board's card, as a `focus-here` names it. */
export const cardTarget = (itemId: string) => `card:${itemId}`;

/** The element a target names on this screen, inside the page that scrolls. A target this build does not know
 * (a cell, from a newer one) is none: the receiver centres the presser's point instead. */
export function targetElementIn(scroller: ParentNode, target: string): HTMLElement | null {
  if (target.startsWith('card:')) {
    return scroller.querySelector<HTMLElement>(
      `[data-plan-card="${CSS.escape(target.slice('card:'.length))}"]`,
    );
  }
  return null;
}

type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
type Page = {
  scrollLeft: number;
  scrollTop: number;
  offsetWidth: number;
  getBoundingClientRect: () => Box;
};

/** The middle of `box` (a box on screen) in `page`'s content, in its layout px: a Sheet drawn at a zoom is scaled
 * on screen, and its scroll is not. */
export function centreInPage(page: Page, box: Box): { x: number; y: number } {
  const frame = page.getBoundingClientRect();
  const scale = page.offsetWidth > 0 && frame.width > 0 ? frame.width / page.offsetWidth : 1;
  return {
    x: (box.left - frame.left + box.width / 2) / scale + page.scrollLeft,
    y: (box.top - frame.top + box.height / 2) / scale + page.scrollTop,
  };
}

/** The view's pan that puts `point` (in the page's content) in the middle of a view of `size`. */
export function panCentring(
  point: { x: number; y: number },
  size: { width: number; height: number },
): { x: number; y: number } {
  return { x: size.width / 2 - point.x, y: size.height / 2 - point.y };
}

/** What the presser is told (bring-focus.md "Rules"). */
export function focusPressMessage(outcome: FocusPressOutcome, asked: number): string {
  if (outcome === 'alone') return 'Nobody else is on this plan right now';
  if (outcome === 'already-there') return 'Everyone else is already looking at it';
  return asked === 1 ? 'Asked 1 person to come and look' : `Asked ${asked} people to come and look`;
}
