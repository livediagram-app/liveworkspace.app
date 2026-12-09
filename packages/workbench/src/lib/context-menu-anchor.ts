// docs/specs/008-canvas/canvas-and-palette.md: where an element's context menu anchors. The menu opens BESIDE the
// element at its top-right corner (so it never covers what you're editing),
// flipping to the top-left when the fixed-width menu wouldn't fit to the right,
// and held a few px off the edge so it clears the element's border. Shared by
// the right-click / long-press handler (BoxedElementView), the arrow's
// right-click / long-press / label handlers (ArrowView, anchored on the hit
// band's bounding box), and the toolbar "More" button (via Canvas) so every
// entry point opens the menu identically.

// ContextMenu renders at a fixed w-56 (14rem = 224px); used to decide whether
// the menu fits to the right of the element before it would clip off-screen.
const CONTEXT_MENU_WIDTH = 224;

// Breathing room between the element edge and the menu, so a thick border /
// selection ring isn't tucked under the menu's edge.
const GAP = 8;

// The least room under an element, in screen px, for the menu to open there when neither side has room (a wide
// element, a slide's title across the window): a few of its rows show before it scrolls. With less, ContextMenu's
// own clamp would push the menu back up over the element (docs/specs/008-canvas/canvas-and-palette.md "The element
// menu sits beside its element").
export const MENU_BELOW_MIN_ROOM = 200;

// Given an element's on-screen rect (DOMRect-like), return the screen-space
// (x, y) the context menu's top-left should sit at: the element's top-right
// corner + a gap, or its top-left minus the menu width + gap when there isn't
// room on the right. When neither side has room, under the element (its rect's
// `bottom` given) if the window leaves MENU_BELOW_MIN_ROOM there, so the menu
// never covers the selection; only an element with no room beside or below it
// gets the menu over it. Vertical clamping is left to ContextMenu itself.
export function elementMenuAnchor(rect: {
  left: number;
  right: number;
  top: number;
  bottom?: number;
}): {
  x: number;
  y: number;
} {
  const leftX = rect.left - CONTEXT_MENU_WIDTH - GAP;
  if (typeof window === 'undefined') return { x: leftX, y: rect.top };
  const vw = window.innerWidth;
  const clampX = (x: number) => Math.min(Math.max(x, GAP), vw - CONTEXT_MENU_WIDTH - GAP);
  if (vw - rect.right >= CONTEXT_MENU_WIDTH + GAP) return { x: rect.right + GAP, y: rect.top };
  if (leftX >= GAP) return { x: leftX, y: rect.top };
  // Neither side has room (a wide element in a narrow window): under it, at its left edge, when there is room.
  if (rect.bottom !== undefined && window.innerHeight - rect.bottom - GAP >= MENU_BELOW_MIN_ROOM) {
    return { x: clampX(rect.left), y: rect.bottom + GAP };
  }
  // Nowhere clear of it: the left-side fallback would land off-screen, so clamp
  // into the viewport and the menu stays reachable, though it must overlap.
  return { x: clampX(leftX), y: rect.top };
}

// The menu that opens beside a label being edited (useEditModeContextMenu): beside the element AND its floating text
// toolbar, which is centred on the element and wider than a small one (an icon, a short pill). Anchored on the
// element alone, the menu sat over the toolbar's right end, where its alignment control is. The toolbar widens the
// rect only sideways: the menu still starts at the element's top.
export function editMenuAnchor(
  element: { left: number; right: number; top: number },
  toolbar: { left: number; right: number } | null,
): { x: number; y: number } {
  if (!toolbar) return elementMenuAnchor(element);
  return elementMenuAnchor({
    left: Math.min(element.left, toolbar.left),
    right: Math.max(element.right, toolbar.right),
    top: element.top,
  });
}
