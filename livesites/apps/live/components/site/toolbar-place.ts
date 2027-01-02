// Where the section toolbar sits (docs/specs/004-interface-design/site-editor.md "Sections"): it never covers the
// page's content. Like every editor's selection toolbar (livedesign's canvas-and-palette.md "Selection popover") it
// sits above what it acts on when there is room, and flips when there is none: inside the section's top corner,
// below it, or inside its foot, at the right first and then the left. "Room" means it covers no words, button,
// picture or other leaf of the page, not the selected node, not the editor's floating chrome, and stays on screen.
// When every place covers something, the one covering least wins. Pure: the canvas measures, this decides.

import type { Box } from './frame-geometry';

/** The page's leaves: what a person reads or presses, which a toolbar keeps off. A box (a card's padding, a band's
 *  colour) may be covered. */
export const PAGE_LEAVES =
  '.ls-text, .ls-btn, .ls-link, .ls-img, .ls-emb, .ls-lc, .ls-icon, .ls-nav a, .ls-menu, .ls-field, .ls-wordmark';

export type ToolbarPlaceInput = {
  /** The frame's width, in frame px. */
  frameWidth: number;
  /** The selected section's box in the frame. */
  section: Box;
  /** The selected node's box, when a node inside the section is selected. */
  selected: Box | null;
  /** The toolbar's size, in frame px (its screen size over the zoom). */
  size: { width: number; height: number };
  /** The page's leaves (words, buttons, pictures, the navigation), in frame px. */
  content: Box[];
  /** What it must never cover: the editor's floating chrome, in frame px. */
  blocked: Box[];
  /** The part of the frame on screen, top to bottom, in frame px: a place outside it cannot be seen. */
  visible: { top: number; bottom: number };
  /** The space kept between the toolbar and an edge, in frame px. */
  gap: number;
  /** What a device's body takes above the page, in frame px (device-preview.md "What is over what"). */
  over?: number;
};

export type ToolbarPlace = {
  top: number;
  left: number;
  /** Which place won, for tests and the toolbar's own look. */
  where: 'above' | 'inside-top' | 'below' | 'inside-bottom';
  side: 'right' | 'left';
  /** True when no place was clear and the least covering one was taken. */
  covers: boolean;
};

const overlap = (a: Box, b: Box) => {
  const w = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const h = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
};

export function placeSectionToolbar(input: ToolbarPlaceInput): ToolbarPlace {
  const { section, size, gap, frameWidth } = input;
  const bottom = section.top + section.height;
  // At the page's very top the device's body is what it stands above, never on.
  const lift = section.top < 1 ? (input.over ?? 0) : 0;
  const rows: { where: ToolbarPlace['where']; top: number }[] = [
    { where: 'above', top: section.top - lift - size.height - gap },
    { where: 'inside-top', top: section.top + gap },
    { where: 'below', top: bottom + gap },
    { where: 'inside-bottom', top: bottom - size.height - gap },
  ];
  const sides: { side: ToolbarPlace['side']; left: number }[] = [
    { side: 'right', left: Math.max(0, frameWidth - size.width - gap) },
    { side: 'left', left: Math.min(gap, Math.max(0, frameWidth - size.width)) },
  ];
  let best: (ToolbarPlace & { cost: number }) | null = null;
  for (const row of rows) {
    // Inside places need a section tall enough to hold the toolbar clear of its own edges.
    if (row.where.startsWith('inside') && section.height < size.height + gap * 2) continue;
    for (const s of sides) {
      const box: Box = { top: row.top, left: s.left, width: size.width, height: size.height };
      // Never over the selection, never over the editor's chrome, never off screen.
      if (input.selected && overlap(box, input.selected) > 0) continue;
      if (input.blocked.some((b) => overlap(box, b) > 0)) continue;
      const onScreen = box.top >= input.visible.top && box.top + box.height <= input.visible.bottom;
      const cost = input.content.reduce((sum, c) => sum + overlap(box, c), 0);
      if (onScreen && cost === 0)
        return { top: row.top, left: s.left, where: row.where, side: s.side, covers: false };
      // Off screen counts as covering everything: a place in view that covers a little beats one out of sight.
      const total = onScreen ? cost : cost + size.width * size.height * 1e3;
      if (!best || total < best.cost)
        best = {
          top: row.top,
          left: s.left,
          where: row.where,
          side: s.side,
          covers: true,
          cost: total,
        };
    }
  }
  if (best) {
    const { cost: _cost, ...place } = best;
    return place;
  }
  // Nowhere passes even the hard rules (a tiny section under a selected node): above, at the right, as before.
  return {
    top: section.top - lift - size.height - gap,
    left: sides[0]!.left,
    where: 'above',
    side: 'right',
    covers: true,
  };
}
