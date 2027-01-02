import { describe, expect, it } from 'vitest';
import {
  FIT,
  PDF_ZOOM_MAX,
  PDF_ZOOM_MIN,
  clampScale,
  currentRow,
  fitScale,
  keepPlace,
  layoutPages,
  nearRows,
  nextStop,
  rowAt,
  rowOfPage,
} from './page-layout';

const A4 = { width: 595, height: 842 };
const pages = (count: number, scale = 1, two = false, sizeOf = (_: number) => A4) =>
  layoutPages({ count, sizeOf, scale, two, stageWidth: 1200, top: 24 });

describe('where a PDF’s pages stand', () => {
  it('centres one page to a row, a gap between rows', () => {
    const { rows, width, height } = pages(3);
    expect(rows.map((r) => r.top)).toEqual([24, 882, 1740]);
    expect(rows[0]!.pages[0]).toMatchObject({ n: 1, left: (1200 - 595) / 2 });
    expect(width).toBe(1200);
    expect(height).toBe(1740 + 842 + 24);
  });

  it('puts two side by side, a last one alone at the left of its pair', () => {
    const { rows } = pages(3, 0.5, true);
    expect(rows.map((r) => r.pages.map((p) => p.n))).toEqual([[1, 2], [3]]);
    expect(rows[1]!.pages[0]!.left).toBe(rows[0]!.pages[0]!.left);
    expect([rowOfPage(1, true), rowOfPage(2, true), rowOfPage(3, true)]).toEqual([0, 0, 1]);
    expect(rowOfPage(3, false)).toBe(2);
  });

  it('widens the sheet for a page larger than the stage', () => {
    const { width, rows } = pages(1, 3);
    expect(width).toBe(595 * 3 + 32);
    expect(rows[0]!.pages[0]!.left).toBe(16);
  });

  it('opens a page as wide as the stage allows, no larger than reads well', () => {
    expect(fitScale(A4, 1268, false, FIT.desktop)).toBe(1.25);
    expect(fitScale(A4, 390, false, FIT.phone)).toBeCloseTo(374 / 595);
    expect(fitScale(A4, 834, false, FIT.tablet)).toBeCloseTo(698 / 595);
    expect(fitScale(A4, 1880, true, FIT.wide)).toBeCloseTo((1880 - 176 - 24) / 2 / 595);
    // A stage not measured yet still has a scale.
    expect(fitScale(A4, 0, false, FIT.desktop)).toBe(PDF_ZOOM_MIN);
  });

  it('zooms by stops, and stays within them', () => {
    expect(nextStop(1.25, 1)).toBe(1.5);
    expect(nextStop(1.25, -1)).toBe(1.1);
    expect(nextStop(1.17, 1)).toBe(1.25);
    expect(nextStop(PDF_ZOOM_MAX, 1)).toBe(PDF_ZOOM_MAX);
    expect(nextStop(PDF_ZOOM_MIN, -1)).toBe(PDF_ZOOM_MIN);
    expect([clampScale(99), clampScale(0), clampScale(NaN)]).toEqual([
      PDF_ZOOM_MAX,
      PDF_ZOOM_MIN,
      1,
    ]);
  });

  it('knows the row at a height, those near the screen, and the one being read', () => {
    const layout = pages(500);
    const at = (top: number) => ({ top, left: 0, width: 1200, height: 800 });
    expect(rowAt(layout.rows, -50)).toBe(0);
    expect(rowAt(layout.rows, 1e9)).toBe(499);
    expect(nearRows(layout, at(0))).toEqual([0, 1]);
    const [first, last] = nearRows(layout, at(200_000));
    expect(last - first).toBeLessThan(5);
    expect(currentRow(layout, at(0))).toBe(0);
    expect(currentRow(layout, at(layout.rows[9]!.top))).toBe(9);
    expect(currentRow(layout, at(layout.height - 800))).toBe(499);
  });

  it('keeps the place read when the zoom changes', () => {
    const was = pages(20, 1);
    const now = pages(20, 2);
    const half = was.rows[4]!.top + 421;
    const to = keepPlace(
      was,
      now,
      { top: half, left: 0, width: 1200, height: 800 },
      { x: 600, y: 0 },
    );
    expect(to.top).toBeCloseTo(now.rows[4]!.top + 842);
    expect(to.left).toBeCloseTo(now.width / 2 - 600);
  });

  it('keeps it when a page above turns out another shape, and when pages pair up', () => {
    const was = pages(20, 1);
    const at = { top: was.rows[6]!.top, left: 0, width: 1200, height: 800 };
    const wider = pages(20, 1, false, (n) => (n === 2 ? { width: 842, height: 595 } : A4));
    expect(keepPlace(was, wider, at, { x: 600, y: 0 }).top).toBe(wider.rows[6]!.top);
    const paired = pages(20, 1, true);
    expect(keepPlace(was, paired, at, { x: 600, y: 0 }).top).toBe(paired.rows[3]!.top);
    // In the gap under a page, a place is so many pixels on.
    const gap = { ...at, top: was.rows[6]!.top + 842 + 10 };
    expect(keepPlace(was, pages(20, 2), gap, { x: 600, y: 0 }).top).toBe(
      pages(20, 2).rows[6]!.top + 1684 + 10,
    );
  });

  it('stays where it is when the page is no longer there', () => {
    const at = { top: 900, left: 3, width: 1200, height: 800 };
    expect(keepPlace(pages(3), pages(1), at, { x: 0, y: 0 })).toEqual({ top: 900, left: 3 });
  });
});
