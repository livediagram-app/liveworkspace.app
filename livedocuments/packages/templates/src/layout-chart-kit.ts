// The chart parts both layout catalogues' Data layouts share (docs/specs/007-editor/pages-mode.md "Slide layouts", Data,
// and "Layouts", Data infographics): element helpers, never a layout's builder. A chart is a real chart element an
// author edits in Data, highlighted by colour: the mark the headline is about keeps the theme's chart colour, the marks
// that are context take a quiet slate of their own (a per-datum colour), and its text is sized for the room.
import type { PieSlice } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';

/** The quiet slate the marks that are context take, so the one the headline is about leads: a mid slate reads as
 *  recessive on a light page and a dark one alike, and differs from every theme's chart colour in lightness. */
export const CHART_CONTEXT = '#8a98ac';
/** The lighter slates a share's smaller parts step through after CHART_CONTEXT, so the chart's key tells them apart. */
export const SHARE_SLATES = [CHART_CONTEXT, '#b4bfcd', '#d5dce5'] as const;

// How a chart grows its text with its size (chart-style.ts chartTextScale): by its short side over 240 px, to the 0.6.
const chartGrow = (w: number, h: number) => Math.max(1, (Math.min(w, h) / 240) ** 0.6);

/** A chart's own text size (an exact px, the Text Size a chart stores): its axis and category labels drawn `units` of
 *  the box's short side tall once the chart grows them with its size (chart-style.ts chartTickPx, chartTextScale). */
export function chartTextPx(k: Kit, w: number, h: number, units: number): number {
  return Math.min(48, Math.max(6, Math.round((k.u * units) / (0.8 * chartGrow(w, h)))));
}

/** A chart's data with one mark highlighted: every slice but `highlight` given the context slate, `highlight` left to
 *  the theme's chart colour, so the mark the headline is about leads and a theme change re-colours it. */
export function chartHighlight(
  data: readonly (readonly [string, number])[],
  highlight: number,
  slates: readonly string[] = [CHART_CONTEXT],
): PieSlice[] {
  let n = 0;
  return data.map(([label, value], i) =>
    i === highlight ? { label, value } : { label, value, color: slates[n++ % slates.length]! },
  );
}

/** How tall a chart's key below it stands (chart-frame.ts: a third of the chart at most, 72 px grown with the chart). */
export function chartKeyHeight(w: number, h: number, textPx: number): number {
  const grow = chartGrow(w, h);
  return Math.min(h * 0.32, 72 * grow * Math.max(1, (textPx * grow) / 18));
}

/** Where a doughnut's hole is, in a chart's area (x, y, w, h: the chart less its key): its centre and radius
 *  (chart-marks.ts: the ring's radius 0.43 of the area's short side, the hole 0.6 of it). */
export function doughnutHole(x: number, y: number, w: number, h: number) {
  return { cx: x + w / 2, cy: y + h / 2, r: Math.min(w, h) * 0.43 * 0.6 };
}

/** How wide a chart's key beside it stands (chart-frame.ts: 130 px grown with the chart, at most 0.4 of its width). */
export function chartKeyWidth(w: number, h: number): number {
  return Math.min(w * 0.4, 130 * chartGrow(w, h));
}
