// Which links on a page are ours (extension.md "Live links"): an item link, by shared/apps parseItemLink, on a text
// link the page has not made into a card or an image, and never inside something the person is writing.
import { parseItemLink, type ItemLink } from '../../shared/apps';

/** The most links one page gains a badge on: enough for any thread, never the whole of an endless feed. */
export const LINKS_MAX = 300;

/** Elements that make a link a block or a picture rather than words in a sentence. */
const NOT_TEXT =
  'img,svg,picture,video,canvas,div,p,h1,h2,h3,h4,h5,h6,ul,ol,li,table,section,article,figure';

export type Found = { a: HTMLAnchorElement; link: ItemLink };

/** Whether a link can carry a badge: words only, and not in an editor (a badge there would land in the document). */
export function badgeable(a: HTMLAnchorElement): boolean {
  if (!a.textContent?.trim()) return false;
  if (a.querySelector(NOT_TEXT)) return false;
  if (a.isContentEditable || a.closest('[contenteditable]:not([contenteditable="false"])'))
    return false;
  return true;
}

/** The item links under `root` (itself included), at most `budget` of them, skipping those in `seen`. */
export function findItemLinks(
  root: ParentNode,
  budget: number,
  seen: WeakSet<HTMLAnchorElement>,
): Found[] {
  const found: Found[] = [];
  if (budget <= 0) return found;
  const anchors: HTMLAnchorElement[] =
    root instanceof HTMLAnchorElement
      ? [root]
      : [...root.querySelectorAll<HTMLAnchorElement>('a[href]')];
  for (const a of anchors) {
    if (seen.has(a)) continue;
    seen.add(a);
    const link = parseItemLink(a.href);
    if (!link || !badgeable(a)) continue;
    found.push({ a, link });
    if (found.length >= budget) break;
  }
  return found;
}

/** The item link an event happened on: the nearest anchor up from its target, inside or outside a shadow root. */
export function linkOf(
  target: EventTarget | null,
): { a: HTMLAnchorElement; link: ItemLink } | null {
  const a = target instanceof Element ? target.closest<HTMLAnchorElement>('a[href]') : null;
  const link = a ? parseItemLink(a.href) : null;
  return a && link ? { a, link } : null;
}
