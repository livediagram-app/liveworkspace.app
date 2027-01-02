// `fit-content` stops at the card's maximum width once its words wrap, leaving the ragged end of the longest line as
// empty space on the right. This takes the card in to that line, so a wrapped hint is also only as wide as its words
// (docs/specs/004-interface-design/tooltips-hover-cards-popovers.md "Fits its content"). Left to CSS where the words
// cannot be measured, or where the narrower card would wrap differently.

const px = (value: string) => parseFloat(value) || 0;

// What the boxes round a line's words add to its end: a badge's padding, say.
function endOfBoxes(node: Node, surface: HTMLElement, win: Window): number {
  let end = 0;
  for (let el = node.parentElement; el && el !== surface; el = el.parentElement) {
    const style = win.getComputedStyle(el);
    end += px(style.paddingRight) + px(style.borderRightWidth);
  }
  return end;
}

export function fitToWords(surface: HTMLElement): void {
  surface.style.width = '';
  const doc = surface.ownerDocument;
  const win = doc.defaultView!;
  const range = doc.createRange();
  if (!range.getClientRects) return;
  const box = surface.getBoundingClientRect();
  // The card is first measured off screen, where every edge is negative.
  let right = -Infinity;
  const words = doc.createTreeWalker(surface, 4 /* NodeFilter.SHOW_TEXT */);
  for (let node = words.nextNode(); node; node = words.nextNode()) {
    range.selectNodeContents(node);
    const end = endOfBoxes(node, surface, win);
    for (const rect of range.getClientRects()) right = Math.max(right, rect.right + end);
  }
  // A card's one control (HoverCard `action`) and a drawn mark can reach past the words.
  for (const drawn of surface.querySelectorAll('button, a, svg, img')) {
    right = Math.max(right, drawn.getBoundingClientRect().right);
  }
  if (right === -Infinity) return;
  const style = win.getComputedStyle(surface);
  const width = Math.ceil(right - box.left + px(style.paddingRight) + px(style.borderRightWidth));
  if (width >= box.width) return;
  surface.style.width = `${width}px`;
  // A line broke that had not: leave the card as CSS drew it.
  if (surface.getBoundingClientRect().height > box.height + 0.5) surface.style.width = '';
}
