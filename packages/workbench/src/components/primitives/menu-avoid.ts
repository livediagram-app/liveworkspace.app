import { createContext } from 'react';
import type { Box } from './menu-flyout-side';

// What a menu is about, on screen, for its flyouts to keep clear of (docs/specs/008-canvas/canvas-and-palette.md
// "A flyout keeps clear of what the menu is about"). An element or selection menu provides it (ContextMenu's
// `avoidIds`); every other menu leaves it null.
export const MenuAvoidContext = createContext<(() => Box | null) | null>(null);

// The screen box around the canvas elements with these ids (each drawn with `data-element-id`). Where an id is
// drawn more than once (a nested copy, a preview), its largest box on screen counts. Null when none is shown.
export function elementsBox(ids: readonly string[]): Box | null {
  let out: Box | null = null;
  for (const id of ids) {
    let best: DOMRect | null = null;
    for (const node of document.querySelectorAll(`[data-element-id="${CSS.escape(id)}"]`)) {
      const r = node.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (!best || r.width * r.height > best.width * best.height) best = r;
    }
    if (!best) continue;
    out = out
      ? {
          left: Math.min(out.left, best.left),
          top: Math.min(out.top, best.top),
          right: Math.max(out.right, best.right),
          bottom: Math.max(out.bottom, best.bottom),
        }
      : { left: best.left, top: best.top, right: best.right, bottom: best.bottom };
  }
  return out;
}
