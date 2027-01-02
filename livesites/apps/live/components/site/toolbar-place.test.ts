// Where the section toolbar sits (docs/specs/004-interface-design/site-editor.md "Sections").
import { describe, expect, it } from 'vitest';
import { placeSectionToolbar, type ToolbarPlaceInput } from './toolbar-place';
import type { Box } from './frame-geometry';

const box = (top: number, left: number, width: number, height: number): Box => ({
  top,
  left,
  width,
  height,
});

// A 1280 frame: a header (0 to 80) with links and a button at its right, then a hero (80 to 900) with a heading.
const header = [box(24, 900, 300, 32), box(24, 40, 160, 32)];
const heroHeading = box(240, 40, 700, 120);
const base: ToolbarPlaceInput = {
  frameWidth: 1280,
  section: box(80, 0, 1280, 820),
  selected: null,
  size: { width: 400, height: 50 },
  content: [...header, heroHeading],
  blocked: [],
  visible: { top: -200, bottom: 2000 },
  gap: 8,
};

describe('the section toolbar', () => {
  it('sits above a section when that covers nothing', () => {
    const at = placeSectionToolbar({ ...base, content: [heroHeading] });
    expect(at).toMatchObject({ where: 'above', side: 'right', covers: false });
    expect(at.top).toBe(80 - 50 - 8);
    expect(at.left).toBe(1280 - 400 - 8);
  });

  it("flips inside the section's top rather than cover the header's links", () => {
    const at = placeSectionToolbar(base);
    expect(at).toMatchObject({ where: 'inside-top', side: 'right', covers: false });
    expect(at.top).toBe(88);
  });

  it('keeps clear of the selected node', () => {
    const selected = box(84, 860, 400, 70);
    const at = placeSectionToolbar({ ...base, selected, content: [...base.content, selected] });
    expect(at).toMatchObject({ where: 'inside-top', side: 'left', covers: false });
  });

  it("goes below when the section's top is full and nothing is under it", () => {
    const full = box(88, 0, 1280, 100);
    const at = placeSectionToolbar({ ...base, content: [...header, full, box(400, 0, 1280, 500)] });
    expect(at).toMatchObject({ where: 'below', covers: false });
    expect(at.top).toBe(900 + 8);
  });

  it('tries the left before covering anything', () => {
    const right = box(0, 700, 580, 200);
    const at = placeSectionToolbar({
      ...base,
      content: [right, box(860, 0, 1280, 200)],
      section: box(80, 0, 1280, 820),
    });
    expect(at).toMatchObject({ where: 'above', side: 'left', covers: false });
  });

  it("never sits on the editor's chrome or off screen", () => {
    const at = placeSectionToolbar({
      ...base,
      content: [heroHeading],
      blocked: [box(0, 0, 1280, 60)],
      visible: { top: 0, bottom: 2000 },
    });
    expect(at).toMatchObject({ where: 'inside-top', side: 'right' });
    const offScreen = placeSectionToolbar({
      ...base,
      content: [heroHeading],
      visible: { top: 40, bottom: 2000 },
    });
    expect(offScreen.where).toBe('inside-top');
  });

  it('covers as little as it can when every place covers something', () => {
    const everywhere = box(-200, 0, 1280, 1400);
    const small = box(80 - 58, 1280 - 408, 20, 10);
    const at = placeSectionToolbar({ ...base, content: [everywhere, small] });
    expect(at.covers).toBe(true);
    expect([at.where, at.side]).not.toEqual(['above', 'right']);
  });

  it('clears a device’s body over the page’s very top, and is as it was further down', () => {
    const header = box(0, 0, 402, 72);
    const at = placeSectionToolbar({ ...base, section: header, content: [], over: 110 });
    expect(at).toMatchObject({ where: 'above', covers: false });
    expect(at.top).toBe(-110 - 50 - 8);
    const lower = placeSectionToolbar({ ...base, content: [], over: 110 });
    expect(lower.top).toBe(80 - 50 - 8);
  });
});
