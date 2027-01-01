// A daily series as a line in a 0..100 box, stretched to its container with `preserveAspectRatio="none"` and a
// non-scaling stroke: the telemetry page's charts and livesites's site dashboard draw through it, with no charting
// library. Pure.

export const VIEW_W = 100;
export const VIEW_H = 100;
// Vertical breathing room (in viewBox units) so the peak doesn't touch the
// top edge and a flat line doesn't sit exactly on the baseline.
export const PAD_TOP = 8;

export type Point = { x: number; y: number };

export function plot(values: number[], max: number): Point[] {
  const n = values.length;
  return values.map((v, i) => ({
    x: n > 1 ? (i / (n - 1)) * VIEW_W : VIEW_W / 2,
    y: VIEW_H - PAD_TOP - (v / max) * (VIEW_H - PAD_TOP),
  }));
}

export function linePath(points: Point[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
}

export function areaPath(points: Point[]): string {
  if (points.length === 0) return '';
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return `${linePath(points)} L ${last.x} ${VIEW_H} L ${first.x} ${VIEW_H} Z`;
}
