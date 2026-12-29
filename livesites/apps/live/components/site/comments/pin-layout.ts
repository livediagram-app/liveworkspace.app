// Where a frame's section thread pins sit (docs/specs/030-site/section-comments.md "On the canvas"), pure: each a
// little below its section's top, and never over the one before it, in frame px at the canvas's zoom.

/** A pin's size on screen, whatever the zoom. */
export const PIN_PX = 28;
/** How far below its section's top a pin sits, on screen. */
const INSET_PX = 10;
/** The least room between two pins' tops, on screen. */
const SPACING_PX = PIN_PX + 6;

export type PinSpot = { sectionId: string; top: number };

/** Each pin's top in frame px: its section's top plus the inset, pushed down past the pin before it. */
export function pinTops(spots: readonly PinSpot[], zoom: number): number[] {
  const z = zoom > 0 ? zoom : 1;
  const out: number[] = [];
  let floor = -Infinity;
  for (const spot of spots) {
    const top = Math.max(spot.top + INSET_PX / z, floor);
    out.push(top);
    floor = top + SPACING_PX / z;
  }
  return out;
}
