// The writing's draw operations (article-snapshot.ts) painted: as SVG markup for the SVG export and for
// rasterising, or straight onto a canvas, whose text then uses the page's own loaded web fonts.
import type { ArticleTextRun } from '@liveworkspace/element-model/article-draw-ops';
import type { ArticleDrawOp } from '@liveworkspace/document-model';

export { articleOpsToSvg } from '@liveworkspace/document-model';

type TextOp = Extract<ArticleDrawOp, { k: 'text' }>;

// A line's underline and strikethrough, across `w` px from `x`.
function drawLines(
  ctx: CanvasRenderingContext2D,
  on: { underline?: boolean; strike?: boolean },
  x: number,
  y: number,
  w: number,
  size: number,
): void {
  const thick = Math.max(1, size / 16);
  if (on.underline) ctx.fillRect(x, y + size * 0.12, w, thick);
  if (on.strike) ctx.fillRect(x, y - size * 0.3, w, thick);
}

// Where a line `w` px wide starts, by its anchor.
const leftOf = (op: TextOp, w: number) =>
  op.anchor === 'end' ? op.x - w : op.anchor === 'middle' ? op.x - w / 2 : op.x;

// A line of several styles: each stretch after the one before (leftwards in a right-to-left line), measured in its own
// font, the whole set at its anchor.
function drawRuns(ctx: CanvasRenderingContext2D, op: TextOp): void {
  const sizeOf = (r: ArticleTextRun) => r.size ?? op.size;
  const fontOf = (r: ArticleTextRun) =>
    `${r.style} ${r.weight} ${sizeOf(r)}px ${r.family ?? op.family}`;
  const widths = op.runs!.map((r) => {
    ctx.font = fontOf(r);
    return ctx.measureText(r.text).width;
  });
  const total = widths.reduce((a, w) => a + w, 0);
  let x = leftOf(op, total) + (op.rtl ? total : 0);
  ctx.textAlign = 'left';
  op.runs!.forEach((r, i) => {
    const w = widths[i]!;
    if (op.rtl) x -= w;
    const y = op.y - (r.rise ?? 0);
    ctx.font = fontOf(r);
    ctx.fillStyle = r.color ?? op.color;
    ctx.fillText(r.text, x, y);
    drawLines(ctx, r, x, y, w, sizeOf(r));
    if (!op.rtl) x += w;
  });
}

/** The operations painted onto a canvas already set to canvas coordinates. */
export function drawArticleOps(ctx: CanvasRenderingContext2D, ops: readonly ArticleDrawOp[]): void {
  ctx.save();
  for (const op of ops) {
    if (op.k === 'rect') {
      ctx.fillStyle = op.fill;
      ctx.beginPath();
      if (op.r && ctx.roundRect) ctx.roundRect(op.x, op.y, op.w, op.h, op.r);
      else ctx.rect(op.x, op.y, op.w, op.h);
      ctx.fill();
    } else if (op.k === 'line') {
      ctx.strokeStyle = op.stroke;
      ctx.lineWidth = op.width;
      ctx.setLineDash(op.dash ? [op.width, op.width * 2] : []);
      ctx.beginPath();
      ctx.moveTo(op.x1, op.y1);
      ctx.lineTo(op.x2, op.y2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (op.k === 'empty') {
      // An empty cell's marker is for a PDF's tags: nothing to paint.
      continue;
    } else if (op.k === 'check') {
      const { x, y, size: z } = op;
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = op.stroke;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x + 0.75, y + 0.75, z - 1.5, z - 1.5, 4);
      else ctx.rect(x + 0.75, y + 0.75, z - 1.5, z - 1.5);
      if (op.done) {
        ctx.fillStyle = op.stroke;
        ctx.fill();
      }
      ctx.stroke();
      if (op.done) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + z * 0.28, y + z * 0.52);
        ctx.lineTo(x + z * 0.44, y + z * 0.69);
        ctx.lineTo(x + z * 0.74, y + z * 0.33);
        ctx.stroke();
      }
    } else {
      ctx.font = `${op.style} ${op.weight} ${op.size}px ${op.family}`;
      ctx.fillStyle = op.color;
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = op.anchor === 'end' ? 'right' : op.anchor === 'middle' ? 'center' : 'left';
      ctx.direction = op.rtl ? 'rtl' : 'ltr';
      if (op.runs) drawRuns(ctx, op);
      else ctx.fillText(op.text, op.x, op.y);
      if (!op.runs && (op.underline || op.strike)) {
        const w = ctx.measureText(op.text).width;
        drawLines(ctx, op, leftOf(op, w), op.y, w, op.size);
      }
    }
  }
  ctx.restore();
}
