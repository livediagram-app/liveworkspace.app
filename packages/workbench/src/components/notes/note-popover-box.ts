// Where a note's popover sits and how wide it draws (each product's docs/specs/009-elements/rich-text-notes.md
// "The popover"), one copy for every editor with notes.
import { clampIntoRange } from '@liveworkspace/ui';
import { VIEWPORT_EDGE_MARGIN as EDGE_MARGIN } from '../../lib/clamp-to-viewport';

// 26rem, the popover's width wherever it fits. On a phone it is capped at the viewport less both edge margins (374px
// at 390px wide), so it stays wholly on screen.
const WIDTH = 416;
// Rough popover height, used only to decide whether to flip above the element. Generous: toolbar + an 11rem editor +
// the footer row.
const APPROX_HEIGHT = 320;
const GAP = 12;

/** Anchored at the element's bottom-centre (the rendered div shifts itself left by half its width), flipped above the
 *  element when there is no room below, and clamped so the whole width stays inside the viewport's edge margins. */
export function notePopoverBox(
  rect: Pick<DOMRect, 'left' | 'top' | 'bottom' | 'width'>,
  viewport: { width: number; height: number },
): { left: number; top: number; width: number } {
  const width = Math.max(0, Math.min(WIDTH, viewport.width - EDGE_MARGIN * 2));
  const halfW = width / 2;
  const left = clampIntoRange(
    rect.left + rect.width / 2,
    halfW + EDGE_MARGIN,
    viewport.width - halfW - EDGE_MARGIN,
  );
  let top = rect.bottom + GAP;
  if (top + APPROX_HEIGHT > viewport.height - EDGE_MARGIN) top = rect.top - GAP - APPROX_HEIGHT;
  return { left, top: Math.max(EDGE_MARGIN, top), width };
}
