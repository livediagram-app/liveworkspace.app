// Capture's markup (extension.md "Capture": Box, Arrow, Text and Blur, with Undo). Shapes live in the crop's own
// pixels and are drawn over it in order, so Undo is dropping the last one and drawing again.
import type { Point, Rect } from './crop';

export type Tool = 'box' | 'arrow' | 'text' | 'blur';

export type Shape =
  | { tool: 'box'; rect: Rect }
  | { tool: 'arrow'; from: Point; to: Point }
  | { tool: 'text'; at: Point; text: string }
  | { tool: 'blur'; rect: Rect };

/** The markup ink: the mockup's rose, loud on any page. */
export const INK = '#e11d48';

/** How big a blur's blocks are, in CSS px: big enough that text under it can't be read back. */
export const BLUR_CELL = 10;

/** Averages each `cell` square of `rect` in an RGBA buffer, in place. */
export function pixelate(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  rect: Rect,
  cell: number,
): void {
  const size = Math.max(1, Math.round(cell));
  const x0 = Math.max(0, Math.floor(rect.x));
  const y0 = Math.max(0, Math.floor(rect.y));
  const x1 = Math.min(width, Math.ceil(rect.x + rect.w));
  const y1 = Math.min(height, Math.ceil(rect.y + rect.h));
  for (let by = y0; by < y1; by += size) {
    for (let bx = x0; bx < x1; bx += size) {
      const ex = Math.min(bx + size, x1);
      const ey = Math.min(by + size, y1);
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      for (let y = by; y < ey; y++) {
        for (let x = bx; x < ex; x++) {
          const i = (y * width + x) * 4;
          r += data[i] ?? 0;
          g += data[i + 1] ?? 0;
          b += data[i + 2] ?? 0;
          a += data[i + 3] ?? 0;
          n++;
        }
      }
      if (!n) continue;
      r = Math.round(r / n);
      g = Math.round(g / n);
      b = Math.round(b / n);
      a = Math.round(a / n);
      for (let y = by; y < ey; y++) {
        for (let x = bx; x < ex; x++) {
          const i = (y * width + x) * 4;
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = a;
        }
      }
    }
  }
}

/** The two barbs of an arrow's head at `to`, `size` long, 28 degrees off the shaft. */
export function arrowHead(from: Point, to: Point, size: number): [Point, Point] {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const spread = (28 * Math.PI) / 180;
  return [
    { x: to.x - size * Math.cos(angle - spread), y: to.y - size * Math.sin(angle - spread) },
    { x: to.x - size * Math.cos(angle + spread), y: to.y - size * Math.sin(angle + spread) },
  ];
}

/** A shape worth keeping: a box or blur with some area, an arrow with some length, text with words. */
export function isShape(shape: Shape): boolean {
  if (shape.tool === 'text') return shape.text.trim().length > 0;
  if (shape.tool === 'arrow')
    return Math.hypot(shape.to.x - shape.from.x, shape.to.y - shape.from.y) >= 6;
  return shape.rect.w >= 4 && shape.rect.h >= 4;
}

/** The base crop with every shape over it, in order. `scale` is the crop's pixels per CSS px, so strokes and type
 *  read the same at any devicePixelRatio. */
export function drawMarkup(
  ctx: CanvasRenderingContext2D,
  base: CanvasImageSource,
  size: { w: number; h: number },
  shapes: Shape[],
  scale: number,
): void {
  ctx.clearRect(0, 0, size.w, size.h);
  ctx.drawImage(base, 0, 0, size.w, size.h);
  for (const shape of shapes) {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = 3 * scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (shape.tool === 'blur') {
      const r = shape.rect;
      const x = Math.max(0, Math.floor(r.x));
      const y = Math.max(0, Math.floor(r.y));
      const w = Math.min(size.w - x, Math.ceil(r.w));
      const h = Math.min(size.h - y, Math.ceil(r.h));
      if (w > 0 && h > 0) {
        const image = ctx.getImageData(x, y, w, h);
        pixelate(image.data, w, h, { x: 0, y: 0, w, h }, BLUR_CELL * scale);
        ctx.putImageData(image, x, y);
      }
    } else if (shape.tool === 'box') {
      const r = shape.rect;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 8 * scale);
      ctx.stroke();
    } else if (shape.tool === 'arrow') {
      const [a, b] = arrowHead(shape.from, shape.to, 16 * scale);
      ctx.beginPath();
      ctx.moveTo(shape.from.x, shape.from.y);
      ctx.lineTo(shape.to.x, shape.to.y);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(shape.to.x, shape.to.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else {
      // A label on a rose pill, as the mockup marks a point: readable over any picture.
      const font = 13 * scale;
      ctx.font = `600 ${font}px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
      const pad = 8 * scale;
      const w = ctx.measureText(shape.text).width + pad * 2;
      const h = font + pad * 1.2;
      ctx.beginPath();
      ctx.roundRect(shape.at.x, shape.at.y - h / 2, w, h, 6 * scale);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(shape.text, shape.at.x + pad, shape.at.y + scale);
    }
    ctx.restore();
  }
}
