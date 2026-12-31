// A ghost's outline as one SVG path (docs/specs/008-canvas/next-item-ghosts.md "Look"): the shared shape geometry's own
// silhouette, so a ghost Decision is the diamond that will land. Every ghost is drawn from a path, whatever its shape.

import { FLOWCHART_STEP_KIND, type FlowchartStepType, type Rect } from '@livediagram/document';
import { shapeGeometry, type ShapePart } from '@liveworkspace/element-model/shape-geometry';
import { boxFit, fitShapePart } from '@liveworkspace/element-model/svg-shape-fit';

type Pt = { x: number; y: number };

const n = (v: number) => Math.round(v * 100) / 100;

/** The 2px stroke is drawn inside the box, as a border is. */
const INSET = 1;

export function roundRectPath(r: Rect, radius: number): string {
  const x = r.x + INSET;
  const y = r.y + INSET;
  const w = Math.max(0, r.width - INSET * 2);
  const h = Math.max(0, r.height - INSET * 2);
  const c = Math.min(Math.max(0, radius - INSET), w / 2, h / 2);
  const arc = (dx: number, dy: number) => `a ${n(c)} ${n(c)} 0 0 1 ${n(dx)} ${n(dy)}`;
  return `M ${n(x + c)} ${n(y)} h ${n(w - c * 2)} ${arc(c, c)} v ${n(h - c * 2)} ${arc(-c, c)} h ${n(c * 2 - w)} ${arc(-c, -c)} v ${n(c * 2 - h)} ${arc(c, -c)} Z`;
}

export function circlePath(c: Pt, radius: number): string {
  const r = Math.max(0, radius - INSET);
  return `M ${n(c.x - r)} ${n(c.y)} a ${n(r)} ${n(r)} 0 1 1 ${n(r * 2)} 0 a ${n(r)} ${n(r)} 0 1 1 ${n(-r * 2)} 0 Z`;
}

export const polygonPath = (points: readonly Pt[]): string =>
  points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${n(p.x)} ${n(p.y)}`).join(' ') + ' Z';

function partPath(part: ShapePart): string {
  if (part.tag === 'path') return part.d;
  if (part.tag === 'polygon') {
    const pts = part.points
      .trim()
      .split(/\s+/)
      .map((p) => p.split(',').map(Number) as [number, number]);
    return polygonPath(pts.map(([x, y]) => ({ x, y })));
  }
  if (part.tag === 'ellipse')
    return `M ${n(part.cx - part.rx)} ${n(part.cy)} a ${n(part.rx)} ${n(part.ry)} 0 1 1 ${n(part.rx * 2)} 0 a ${n(part.rx)} ${n(part.ry)} 0 1 1 ${n(-part.rx * 2)} 0 Z`;
  return '';
}

/** A flowchart step's outline, filling `box`. */
export function stepOutline(type: FlowchartStepType, box: Rect): string {
  if (type === 'process') return roundRectPath(box, 6);
  if (type === 'terminator') return roundRectPath(box, box.height / 2);
  if (type === 'connector')
    return circlePath(
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      Math.min(box.width, box.height) / 2,
    );
  const geometry = shapeGeometry(FLOWCHART_STEP_KIND[type]);
  if (!geometry) return roundRectPath(box, 6);
  const inner = {
    x: box.x + INSET,
    y: box.y + INSET,
    width: Math.max(0, box.width - INSET * 2),
    height: Math.max(0, box.height - INSET * 2),
  };
  const fit = boxFit(geometry, inner);
  return geometry.parts.map((p) => partPath(fitShapePart(p, fit))).join(' ');
}
