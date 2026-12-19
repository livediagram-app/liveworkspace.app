// A guard for the editors' bars (Work Tracker 1990): a control a bar hides at some width, or one with nothing to show,
// must take no slot in the bar's flex row, or the row's gap stands around nothing (an empty strip after Settings on a
// phone, where Send Feedback's smiley hid inside a hover card's wrapper that still stood in the row). It reads the
// Tailwind classes as rendered (jsdom computes no layout), so a test can say which of a bar's items still lay out
// while showing nothing, at a phone's width or a wider one.

/** The width a bar is read at: a phone's (the `phone:` and `max-sm:` variants apply, `sm:` ones don't), or wider. */
export type BarWidth = 'phone' | 'wide';

const DISPLAY = /^(hidden|contents|flex|inline-flex|block|inline-block|inline|grid|inline-grid)$/;
// Elements that show something themselves, whatever their children.
const DRAWN = new Set(['svg', 'img', 'input', 'textarea', 'select', 'canvas', 'video', 'iframe']);

/** The `display` an element's classes give it at `width`, or null where they set none. */
export function displayAt(el: Element, width: BarWidth): string | null {
  if (el.hasAttribute('hidden')) return 'hidden';
  const tokens = (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
  let base: string | null = null;
  let variant: string | null = null;
  for (const token of tokens) {
    const at = token.lastIndexOf(':');
    const prefix = at < 0 ? '' : token.slice(0, at);
    const utility = at < 0 ? token : token.slice(at + 1);
    if (!DISPLAY.test(utility)) continue;
    // `empty:hidden`: gone while it holds nothing.
    if (prefix === 'empty' && utility === 'hidden' && el.childNodes.length === 0) return 'hidden';
    if (prefix === '') base = utility;
    else if (width === 'phone' && (prefix === 'phone' || prefix === 'max-sm')) variant = utility;
    else if (width === 'wide' && (prefix === 'sm' || prefix === 'md' || prefix === 'lg'))
      variant = utility;
  }
  return variant ?? base;
}

const hiddenAt = (el: Element, width: BarWidth) => displayAt(el, width) === 'hidden';

/** Whether an element draws nothing at `width`: hidden, or holding no text and nothing drawn that shows. */
export function showsNothingAt(el: Element, width: BarWidth): boolean {
  if (hiddenAt(el, width)) return true;
  if (DRAWN.has(el.tagName.toLowerCase())) return false;
  // A loading placeholder draws its shapes (the account's skeleton), text or none.
  if (el.getAttribute('aria-busy') === 'true') return false;
  const text = [...el.childNodes].some(
    (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
  );
  if (text) return false;
  return [...el.children].every((child) => showsNothingAt(child, width));
}

/** The items a bar's flex row lays out at `width`: its children, looking through `display: contents` wrappers. */
export function barItemsAt(root: Element, width: BarWidth): Element[] {
  return [...root.children].flatMap((child) => {
    const display = displayAt(child, width);
    if (display === 'hidden') return [];
    return display === 'contents' ? barItemsAt(child, width) : [child];
  });
}

/** The items of a bar's row that still take a slot (and the row's gap) at `width` while showing nothing. */
export function emptyBarSlots(root: Element, width: BarWidth): Element[] {
  return barItemsAt(root, width).filter((item) => showsNothingAt(item, width));
}
