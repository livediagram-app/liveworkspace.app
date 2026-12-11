// Opening a page at a part of it that is no block of its writing (docs/specs/030-knowledgebase/insights.md "The
// cards", Work Tracker 1701): an open comment thread at the page's foot, brought into view and focused, or the page's
// approval, its meta row's pill pressed so its popover opens. The page opens as a search result's does (openPassage);
// the part is looked for once the page is the one showing, every 50 ms for 4 s at most, as a block is
// (go-to-block.ts), since a page not opened this session loads first.
import { prefersReducedMotion } from '@liveknowledge/ui';

const TRY_EVERY_MS = 50;
const TRIES = 80;

/** A thread at a page's foot (PageThreadCard's `data-page-thread-id`). */
export const pageThreadSelector = (id: string): string =>
  `[data-page-thread-id="${CSS.escape(id)}"]`;
/** The approval pill in the open page's meta row (PageApprovalMeta). */
export const APPROVAL_PILL_SELECTOR = '[data-approval-pill]';

/** Waits for `showing()` (the page is the open one) and then for `selector`, and acts on it once; gives up quietly
 *  after 4 s (the page still opens). The first look is a tick after the page is asked for, so the last page's part
 *  is never taken for this one's. */
export function whenPagePart(
  selector: string,
  showing: () => boolean,
  act: (el: HTMLElement) => void,
): void {
  const attempt = (left: number) => {
    const el = showing() ? document.querySelector<HTMLElement>(selector) : null;
    if (el) act(el);
    else if (left > 0) window.setTimeout(() => attempt(left - 1), TRY_EVERY_MS);
  };
  window.setTimeout(() => attempt(TRIES), TRY_EVERY_MS);
}

/** Brings a thread into the middle of the view and focuses it, so a screen reader says where it is. */
export function showPagePart(el: HTMLElement): void {
  el.scrollIntoView?.({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  el.focus({ preventScroll: true });
}

/** Presses a control (the approval pill), opening what it opens. */
export const pressPagePart = (el: HTMLElement): void => el.click();
