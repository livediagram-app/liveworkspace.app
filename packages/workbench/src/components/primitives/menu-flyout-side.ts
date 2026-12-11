// Which side a desktop flyout opens on (docs/specs/008-canvas/canvas-and-palette.md "A flyout can hold a
// flyout"). A flyout in the host menu prefers the right. A nested one prefers the side its PARENT opened to:
// each flyout used to pick alone, so when Tools flipped left the space to the right of its Mind Map row was the
// host menu itself, and the third panel opened over it.
//
// The other side is measured past the whole open chain (the host menu and every flyout above this one), not
// past the trigger row, because beside the row on the far side sits the parent. Only when neither side fits
// does the panel open beside its row on the roomier side and let the caller's clamp overlap what it must.

export type FlyoutSide = 'left' | 'right';

// The horizontal span of a box on screen.
export type Span = { left: number; right: number };

export function flyoutSide({
  trigger,
  chain,
  width,
  viewportWidth,
  prefer,
  margin,
  gap,
}: {
  // The trigger row.
  trigger: Span;
  // Every open menu above this flyout (null for a flyout in the host menu: its row spans that menu).
  chain: Span | null;
  // The panel's own width.
  width: number;
  viewportWidth: number;
  prefer: FlyoutSide;
  margin: number;
  gap: number;
}): { side: FlyoutSide; left: number } {
  const besideRight = trigger.right + gap;
  const besideLeft = trigger.left - gap - width;
  const fits = (left: number) => left >= margin && left + width + margin <= viewportWidth;
  const besideTheRow = prefer === 'right' ? besideRight : besideLeft;
  if (fits(besideTheRow)) return { side: prefer, left: besideTheRow };
  // Crossing over: clear the whole chain, which on that side of the row is the parent and the host menu.
  const other: FlyoutSide = prefer === 'right' ? 'left' : 'right';
  const span = chain
    ? { left: Math.min(chain.left, trigger.left), right: Math.max(chain.right, trigger.right) }
    : trigger;
  const across = other === 'right' ? span.right + gap : span.left - gap - width;
  if (fits(across)) return { side: other, left: across };
  // Neither fits: open beside the row on whichever side has more room, and let the viewport clamp decide the
  // overlap (the least of it).
  const roomRight = viewportWidth - margin - besideRight;
  const roomLeft = trigger.left - gap - margin;
  return roomRight >= roomLeft
    ? { side: 'right', left: besideRight }
    : { side: 'left', left: besideLeft };
}

// A box on screen.
export type Box = { left: number; top: number; right: number; bottom: number };

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

// Moves a placed panel off what its menu is about (docs/specs/008-canvas/canvas-and-palette.md "A flyout keeps
// clear of what the menu is about"): the selected elements, whose hover previews played under the panel. Tried
// in order, each only when it stays on screen and clear: the other side past the open chain, a slide up or down
// beside the menu (the nearer), then past the elements on its own side. When none fits, the panel stays put.
export function steerClear({
  placed,
  side,
  trigger,
  chain,
  avoid,
  viewport,
  margin,
  gap,
}: {
  // The panel where flyoutSide and the vertical rule put it.
  placed: { left: number; top: number; width: number; height: number };
  side: FlyoutSide;
  trigger: Span;
  chain: Span | null;
  avoid: Box | null;
  viewport: { width: number; height: number };
  margin: number;
  gap: number;
}): { side: FlyoutSide; left: number; top: number } {
  const { width, height } = placed;
  const box = (left: number, top: number): Box => ({
    left,
    top,
    right: left + width,
    bottom: top + height,
  });
  const keep = { side, left: placed.left, top: placed.top };
  if (!avoid || !overlaps(box(placed.left, placed.top), avoid)) return keep;
  const fitsX = (left: number) => left >= margin && left + width + margin <= viewport.width;
  const fitsY = (top: number) => top >= margin && top + height + margin <= viewport.height;
  const clear = (left: number, top: number) => !overlaps(box(left, top), avoid);
  // The other side, past every open menu (the host menu and the flyouts above this one).
  const span = chain
    ? { left: Math.min(chain.left, trigger.left), right: Math.max(chain.right, trigger.right) }
    : trigger;
  const other: FlyoutSide = side === 'right' ? 'left' : 'right';
  const across = other === 'right' ? span.right + gap : span.left - gap - width;
  if (fitsX(across) && clear(across, placed.top))
    return { side: other, left: across, top: placed.top };
  // Up or down beside the menu, to whichever edge of the elements is nearer.
  const vertical = [avoid.bottom + gap, avoid.top - gap - height]
    .filter((top) => fitsY(top) && clear(placed.left, top))
    .sort((a, b) => Math.abs(a - placed.top) - Math.abs(b - placed.top));
  if (vertical.length > 0) return { side, left: placed.left, top: vertical[0]! };
  // Past the elements on its own side: a gap from the menu, but beside what it changes rather than over it.
  const past = side === 'left' ? avoid.left - gap - width : avoid.right + gap;
  const offChain = side === 'left' ? past + width <= span.left : past >= span.right;
  if (fitsX(past) && offChain && clear(past, placed.top))
    return { side, left: past, top: placed.top };
  return keep;
}
