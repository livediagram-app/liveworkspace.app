// Pin the element-menu placement rules (docs/specs/008-canvas/canvas-and-palette.md): beside the element on
// the right, flipping left when the right lacks room, and clamped into
// the viewport when neither side fully fits (a wide element in a narrow
// window) so the menu stays reachable. The regression this guards: an
// off-screen left-side fallback that made the menu unreachable, and the
// entry-animation mis-measure that anchored it over the element.
//
// `elementMenuAnchor` reads window.innerWidth; Vitest's Node env has no
// real window, so the tests stub the property (same pattern as
// clamp-to-viewport.test.ts).

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { editMenuAnchor, elementMenuAnchor, MENU_BELOW_MIN_ROOM } from './context-menu-anchor';

const MENU_WIDTH = 224;
const GAP = 8;
const VW = 1200;

const originalWindow = globalThis.window;

beforeEach(() => {
  (globalThis as unknown as { window: { innerWidth: number } }).window = { innerWidth: VW };
});

afterEach(() => {
  if (originalWindow) {
    (globalThis as unknown as { window: Window }).window = originalWindow;
  } else {
    delete (globalThis as unknown as Record<string, unknown>).window;
  }
});

describe('elementMenuAnchor', () => {
  it('opens beside the element top-right when the menu fits on the right', () => {
    const out = elementMenuAnchor({ left: 100, right: 300, top: 50 });
    expect(out).toEqual({ x: 300 + GAP, y: 50 });
  });

  it('flips to the left side when the right lacks room', () => {
    const right = VW - 100; // less than MENU_WIDTH + GAP of space remains
    const out = elementMenuAnchor({ left: 600, right, top: 50 });
    expect(out).toEqual({ x: 600 - MENU_WIDTH - GAP, y: 50 });
  });

  it('clamps into the viewport when neither side fits', () => {
    // Element spans nearly the whole (narrow) window: the left-side
    // fallback would land off-screen at a negative x.
    const out = elementMenuAnchor({ left: 40, right: VW - 40, top: 50 });
    expect(out.x).toBe(GAP);
    expect(out.y).toBe(50);
  });

  it('never places the menu past the right viewport edge', () => {
    const out = elementMenuAnchor({ left: 100, right: 300, top: 50 });
    expect(out.x + MENU_WIDTH + GAP).toBeLessThanOrEqual(VW);
  });

  // Work Tracker 1655: a slide's title across the window leaves no room beside it, so the menu opens under it rather
  // than over the selection.
  describe('when neither side has room', () => {
    const VH = 900;
    beforeEach(() => {
      (globalThis as unknown as { window: { innerWidth: number; innerHeight: number } }).window = {
        innerWidth: VW,
        innerHeight: VH,
      };
    });

    it('opens under the element, at its left edge, when the window leaves room below', () => {
      const out = elementMenuAnchor({ left: 120, right: VW - 120, top: 100, bottom: 260 });
      expect(out).toEqual({ x: 120, y: 260 + GAP });
    });

    it('keeps the menu inside the window when the element starts off its left edge', () => {
      const out = elementMenuAnchor({ left: -50, right: VW + 50, top: 100, bottom: 260 });
      expect(out).toEqual({ x: GAP, y: 260 + GAP });
    });

    it('takes the left side only when the menu fits there whole', () => {
      // 200 px of room on the left is less than the menu: under it, not half over it.
      const out = elementMenuAnchor({ left: 200, right: VW - 100, top: 100, bottom: 300 });
      expect(out).toEqual({ x: 200, y: 300 + GAP });
    });

    it('overlaps, clamped into the window, only with no room below either', () => {
      const bottom = VH - MENU_BELOW_MIN_ROOM; // GAP short of the room it needs
      const out = elementMenuAnchor({ left: 40, right: VW - 40, top: 100, bottom });
      expect(out).toEqual({ x: GAP, y: 100 });
    });
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "Rich text labels": the menu beside a label being edited clears the
// floating text toolbar, which is wider than a small element.
describe('editMenuAnchor', () => {
  it('opens beside the toolbar when it reaches past the element, at the element top', () => {
    const element = { left: 500, right: 600, top: 300 };
    expect(editMenuAnchor(element, { left: 400, right: 700 })).toEqual({ x: 708, y: 300 });
    expect(editMenuAnchor(element, null)).toEqual(elementMenuAnchor(element));
    // A toolbar narrower than the element changes nothing.
    expect(editMenuAnchor(element, { left: 520, right: 580 })).toEqual(elementMenuAnchor(element));
  });
});
