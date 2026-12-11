// Which side a flyout opens on (menu-flyout-side.ts, docs/specs/008-canvas/canvas-and-palette.md "A flyout can
// hold a flyout"). The render tests in MenuFlyoutSection.test.tsx cover the chain; these pin each branch.

import { describe, expect, it } from 'vitest';

import { flyoutSide, steerClear } from './menu-flyout-side';

const base = { width: 200, viewportWidth: 1000, margin: 8, gap: 2 };

describe('flyoutSide', () => {
  it('opens right beside a host-menu row with room', () => {
    expect(
      flyoutSide({ ...base, trigger: { left: 100, right: 300 }, chain: null, prefer: 'right' }),
    ).toEqual({ side: 'right', left: 302 });
  });

  it('flips a host-menu row left when the right has no room', () => {
    expect(
      flyoutSide({ ...base, trigger: { left: 700, right: 900 }, chain: null, prefer: 'right' }),
    ).toEqual({ side: 'left', left: 498 });
  });

  it('keeps a nested flyout on the left its parent flipped to', () => {
    expect(
      flyoutSide({
        ...base,
        trigger: { left: 500, right: 700 },
        chain: { left: 500, right: 900 },
        prefer: 'left',
      }),
    ).toEqual({ side: 'left', left: 298 });
  });

  it('crosses a left-flipped chain to the right of it when the left has no room', () => {
    expect(
      flyoutSide({
        ...base,
        trigger: { left: 100, right: 300 },
        chain: { left: 100, right: 500 },
        prefer: 'left',
      }),
    ).toEqual({ side: 'right', left: 502 });
  });

  it('opens on the roomier side, beside its row, when neither side clears the chain', () => {
    // Right of the row: 1000 - 8 - 502 = 490 of room; left: 300 - 2 - 8 = 290.
    expect(
      flyoutSide({
        ...base,
        width: 600,
        trigger: { left: 300, right: 500 },
        chain: { left: 300, right: 700 },
        prefer: 'left',
      }),
    ).toEqual({ side: 'right', left: 502 });
    // Right of the row: 1000 - 8 - 802 = 190; left: 600 - 2 - 8 = 590.
    expect(
      flyoutSide({
        ...base,
        width: 600,
        trigger: { left: 600, right: 800 },
        chain: { left: 400, right: 800 },
        prefer: 'right',
      }),
    ).toEqual({ side: 'left', left: -2 });
  });
});

// steerClear (docs/specs/008-canvas/canvas-and-palette.md "A flyout keeps clear of what the menu is about").
describe('steerClear', () => {
  const view = { viewport: { width: 1000, height: 800 }, margin: 8, gap: 2 };
  // A host menu at 700-900 whose flyout flipped left to 498-698, hanging from a row at 300.
  const flipped = {
    ...view,
    placed: { left: 498, top: 300, width: 200, height: 200 },
    side: 'left' as const,
    trigger: { left: 700, right: 900 },
    chain: null,
  };

  it('leaves a panel that is clear of the elements where it is', () => {
    expect(
      steerClear({ ...flipped, avoid: { left: 100, top: 300, right: 200, bottom: 400 } }),
    ).toEqual({ side: 'left', left: 498, top: 300 });
    expect(steerClear({ ...flipped, avoid: null })).toEqual({ side: 'left', left: 498, top: 300 });
  });

  it('crosses to the other side of the chain when that fits', () => {
    expect(
      steerClear({
        ...flipped,
        placed: { ...flipped.placed, left: 298 },
        trigger: { left: 500, right: 700 },
        avoid: { left: 400, top: 320, right: 480, bottom: 360 },
      }),
    ).toEqual({ side: 'right', left: 702, top: 300 });
  });

  it('slides down or up beside the menu to the nearer edge of the elements', () => {
    // A short element across the row: just below it is nearer than just above.
    expect(
      steerClear({ ...flipped, avoid: { left: 600, top: 280, right: 690, bottom: 330 } }),
    ).toEqual({ side: 'left', left: 498, top: 332 });
    // Near the bottom of the screen: only above fits.
    expect(
      steerClear({ ...flipped, avoid: { left: 600, top: 450, right: 690, bottom: 700 } }),
    ).toEqual({ side: 'left', left: 498, top: 248 });
  });

  it('opens past the elements on its own side when no slide fits', () => {
    // Taller than the screen leaves room for: no slide, so past its left edge.
    expect(
      steerClear({ ...flipped, avoid: { left: 600, top: 20, right: 690, bottom: 780 } }),
    ).toEqual({ side: 'left', left: 398, top: 300 });
  });

  it('stays put when nothing clears the elements', () => {
    expect(
      steerClear({ ...flipped, avoid: { left: 50, top: 20, right: 690, bottom: 780 } }),
    ).toEqual({ side: 'left', left: 498, top: 300 });
  });
});
