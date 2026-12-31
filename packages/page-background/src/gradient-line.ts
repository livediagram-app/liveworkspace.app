// A CSS linear-gradient's line (docs: CSS Images 3) as SVG user-space end points: through the
// box's centre at the angle (0deg runs bottom to top, 90deg left to right), as long as the box's
// projection onto it.
export function pageGradientLine(
  fill: { angle: number },
  r: { x: number; y: number; width: number; height: number },
) {
  const a = (fill.angle * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const half = (Math.abs(r.width * dx) + Math.abs(r.height * dy)) / 2;
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  return { x1: cx - dx * half, y1: cy - dy * half, x2: cx + dx * half, y2: cy + dy * half };
}
