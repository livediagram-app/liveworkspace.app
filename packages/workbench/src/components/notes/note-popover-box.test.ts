import { describe, expect, it } from 'vitest';
import { notePopoverBox } from './note-popover-box';

// Each product's docs/specs/009-elements/rich-text-notes.md "The popover": 416px wide, capped at the viewport less its
// 8px edge margins, so on a phone it stays wholly on screen (Work Tracker 1178).

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

// A box centred `cx` across, at the top of the screen.
const rectAt = (cx: number) => ({ left: cx - 60, width: 120, top: 100, bottom: 160 });

// The drawn edges: the div is translated left by half its width.
const edges = (box: { left: number; width: number }) => ({
  from: box.left - box.width / 2,
  to: box.left + box.width / 2,
});

describe('notePopoverBox', () => {
  it('keeps its 416px width on a desktop', () => {
    expect(notePopoverBox(rectAt(700), DESKTOP)).toEqual({ left: 700, top: 172, width: 416 });
  });

  it('caps its width on a phone and stays wholly on screen, wherever the element is', () => {
    for (const cx of [0, 60, 195, 330, 390]) {
      const box = notePopoverBox(rectAt(cx), PHONE);
      expect(box.width).toBe(374);
      const { from, to } = edges(box);
      expect(from).toBeGreaterThanOrEqual(8);
      expect(to).toBeLessThanOrEqual(PHONE.width - 8);
    }
  });

  it('clamps a near-edge element on a desktop inside the margins', () => {
    const { from, to } = edges(notePopoverBox(rectAt(1430), DESKTOP));
    expect(to).toBe(DESKTOP.width - 8);
    expect(from).toBe(DESKTOP.width - 8 - 416);
  });

  it('flips above the element when there is no room below, never past the top margin', () => {
    expect(notePopoverBox({ left: 640, width: 120, top: 700, bottom: 760 }, DESKTOP).top).toBe(
      700 - 12 - 320,
    );
    expect(notePopoverBox({ left: 640, width: 120, top: 200, bottom: 700 }, DESKTOP).top).toBe(8);
  });

  it('never draws a negative width on a tiny viewport', () => {
    expect(notePopoverBox(rectAt(5), { width: 10, height: 400 }).width).toBe(0);
  });
});
