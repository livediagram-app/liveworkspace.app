import { describe, expect, it } from 'vitest';
import { computeWritingFrame, READING_TOP_ROOM, WRITING_TEXT_PX } from './reading-frame';

// Screen x / y of a canvas point under a pose (the canvas scales about the middle of `rect`).
const screen = (
  rect: { width: number; height: number },
  pose: { zoom: number; offset: { x: number; y: number } },
  p: { x: number; y: number },
) => ({
  x: rect.width / 2 + pose.zoom * (p.x + pose.offset.x - rect.width / 2),
  y: rect.height / 2 + pose.zoom * (p.y + pose.offset.y - rect.height / 2),
});

describe('computeWritingFrame', () => {
  const a4 = { x: -397, y: -561.5, width: 794, height: 1123 };
  const phone = { width: 390, height: 780 };
  it('draws 16 px body text at 16 px on a phone, the column starting 16 px in', () => {
    const pose = computeWritingFrame(phone, a4, 0, 96, 16, 0.34);
    expect(pose.zoom).toBe(1);
    expect(screen(phone, pose, { x: a4.x + 96, y: a4.y }).x).toBeCloseTo(16);
    expect(screen(phone, pose, { x: a4.x, y: a4.y }).y).toBeCloseTo(READING_TOP_ROOM);
  });
  it('zooms past 100% for small text, under it for large, so the words always draw 16 px', () => {
    expect(computeWritingFrame(phone, a4, 0, 96, 14, 0.34).zoom).toBeCloseTo(WRITING_TEXT_PX / 14);
    expect(computeWritingFrame(phone, a4, 0, 96, 18, 0.34).zoom).toBeCloseTo(WRITING_TEXT_PX / 18);
  });
  it('centres a column that fits across at that zoom (a tablet)', () => {
    const tablet = { width: 768, height: 1000 };
    const pose = computeWritingFrame(tablet, a4, 0, 96, 16, 0.5);
    expect(pose.zoom).toBe(1);
    const left = screen(tablet, pose, { x: a4.x + 96, y: a4.y }).x;
    const right = screen(tablet, pose, { x: a4.x + a4.width - 96, y: a4.y }).x;
    expect(left).toBeCloseTo(tablet.width - right);
  });
  it('never zooms under the page fit', () => {
    const wide = { width: 3000, height: 3000 };
    expect(computeWritingFrame(wide, a4, 0, 96, 16, 2).zoom).toBe(2);
  });
  it('brings a caret far along the line into sight', () => {
    const at = { x: a4.x + a4.width - 100, y: a4.y + 200 };
    const pose = computeWritingFrame(phone, a4, 0, 96, 16, 0.34, at);
    expect(screen(phone, pose, at).x).toBeCloseTo(phone.width - 48);
  });
  it('starts a right-to-left column 16 px in from the right, its caret kept in sight', () => {
    const start = { x: a4.x + a4.width - 96, y: a4.y + 200, rtl: true };
    const pose = computeWritingFrame(phone, a4, 0, 96, 16, 0.34, start);
    expect(screen(phone, pose, start).x).toBeCloseTo(phone.width - 16);
    // A caret far along the line (towards the left) is brought into sight from the left.
    const far = { x: a4.x + 120, y: a4.y + 200, rtl: true };
    expect(screen(phone, computeWritingFrame(phone, a4, 0, 96, 16, 0.34, far), far).x).toBeCloseTo(
      48,
    );
  });
  it('puts a caret low on the page a third of the way down, above a phone keyboard', () => {
    const at = { x: a4.x + 120, y: a4.y + 700 };
    const pose = computeWritingFrame(phone, a4, 0, 96, 16, 0.34, at);
    expect(screen(phone, pose, at).y).toBeCloseTo(phone.height / 3);
    // A caret near the top keeps the page's top where it was framed.
    const top = computeWritingFrame(phone, a4, 0, 96, 16, 0.34, { x: a4.x + 120, y: a4.y + 100 });
    expect(screen(phone, top, a4).y).toBeCloseTo(READING_TOP_ROOM);
  });
});
