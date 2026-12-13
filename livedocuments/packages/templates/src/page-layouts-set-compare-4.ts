// Compare layouts, part four (docs/specs/007-editor/pages-mode.md "Layouts"): Effort
// vs Impact. Same contract as page-layouts.ts: the page's content box in, uncoloured
// elements out, in proportions of the box so each fits every size and orientation; a wide page
// sets things side by side where a stack would be squashed.
import type { Element, TextElement } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';

// ── Effort vs Impact ────────────────────────────────────────────────────

// Each idea, then where it sits: its effort (0 low, 1 high) and its impact (0 low, 1 high).
const IDEAS = [
  ['Fix the sign-up form', 0.18, 0.72],
  ['Weekly email digest', 0.38, 0.62],
  ['Rebuild the mobile app', 0.8, 0.68],
  ['Smarter search', 0.64, 0.6],
  ['Dark mode', 0.32, 0.42],
  ['New icon set', 0.12, 0.34],
  ['Move to a new database', 0.82, 0.38],
] as const;
const QUADRANTS = [
  ['Quick wins', 'Do these first'],
  ['Big bets', 'Plan with care'],
  ['Fill-ins', 'If time allows'],
  ['Money pits', 'Think twice'],
] as const;

function effortImpact(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  // The key beside the plot unless the page is clearly taller than wide.
  const beside = W >= H * 0.85;
  const head = beside
    ? heading(k, 'Where to start')
    : heading(k, 'Where to start', 'Seven ideas on one grid. Start top left.');
  const room = H - head.top;
  const keyRowH = u * 7;
  const keyCols = 2;
  const keyH = Math.ceil(IDEAS.length / keyCols) * keyRowH;
  // The plot: square where it can be, beside its key on a wide page, over it on a tall one.
  const plotW = beside ? Math.min(room, W * 0.58) : W;
  const plotH = beside ? room : Math.min(W, room - keyH - u * 6);
  const axisW = u * 7;
  const axisLabelH = u * 7;
  // The four quadrants, inside the axes.
  const qx = axisW + u * 2;
  const qy = axisLabelH + u;
  const qw = plotW - qx;
  const qh = plotH - qy - axisLabelH - u * 3;
  const qGap = u * 1.5;
  const cellW = (qw - qGap) / 2;
  const cellH = (qh - qGap) / 2;
  const top = head.top;
  const els: Element[] = [...head.els];
  QUADRANTS.forEach(([name, hint], i) => {
    const x = qx + (i % 2) * (cellW + qGap);
    const y = top + qy + Math.floor(i / 2) * (cellH + qGap);
    // The names sit at the outer edge: the top two at their top, the bottom two at their foot.
    const lower = i >= 2;
    const nameH = u * 6;
    const hintH = u * 5;
    const ty = lower ? y + cellH - u * 3 - nameH - hintH : y + u * 3;
    els.push(
      k.shape('square', x, y, cellW, cellH, {
        label: '',
        borderRadius: 'md',
        strokeWidth: i === 0 ? 'thick' : 'none',
      }),
      k.text(x + u * 3, ty, cellW - u * 6, nameH, name, { textSize: 'lg', textBold: true }),
      k.text(x + u * 3, ty + nameH, cellW - u * 6, hintH, hint),
    );
  });
  // The axes: a rule up the left and along the foot, an arrow at each far end, and their names.
  const rule = u * 0.8;
  const arrow = u * 5;
  const axisX = axisW - rule;
  const baseY = top + qy + qh + u;
  els.push(
    k.shape('square', axisX, top + arrow, rule, baseY - top - arrow + rule, {
      label: '',
      borderRadius: 'full',
    }),
    k.shape('icon', axisX + rule / 2 - arrow / 2, top, arrow, arrow, { iconId: 'arrow-up' }),
    k.shape('square', axisX, baseY, plotW - axisX - arrow, rule, {
      label: '',
      borderRadius: 'full',
    }),
    k.shape('icon', plotW - arrow, baseY + rule / 2 - arrow / 2, arrow, arrow, {
      iconId: 'arrow-right',
    }),
    k.text(qx, baseY + u * 2, qw - arrow - u * 2, axisLabelH, 'EFFORT', {
      textBold: true,
      textAlignX: 'right',
      textAlignY: 'middle',
    }),
    k.text(qx, top, qw, axisLabelH, 'IMPACT', { textBold: true, textAlignY: 'middle' }),
  );
  const d = Math.min(u * 8, cellW * 0.22, Math.max(u * 5, (cellH - u * 16) * 0.9));
  // Each idea at its effort and impact, kept clear of its quadrant's name: placed within the
  // room its quadrant leaves beside the name band.
  const band = u * 16;
  IDEAS.forEach(([, effort, impact], i) => {
    const right = effort >= 0.5;
    const upper = impact >= 0.5;
    const fx = (effort - (right ? 0.5 : 0)) / 0.5;
    const fy = (impact - (upper ? 0.5 : 0)) / 0.5;
    const cellX = qx + (right ? cellW + qGap : 0);
    const cellY = top + qy + (upper ? 0 : cellH + qGap);
    const x0 = cellX + d / 2 + u * 2;
    const x1 = cellX + cellW - d / 2 - u * 2;
    const y0 = upper ? cellY + band + d / 2 : cellY + d / 2 + u * 2;
    const y1 = upper ? cellY + cellH - d / 2 - u * 2 : cellY + cellH - band - d / 2;
    const cx = x0 + fx * (x1 - x0);
    const cy = y1 >= y0 ? y1 - fy * (y1 - y0) : (y0 + y1) / 2;
    els.push(
      // The idea's place on the matrix: a Step number (docs/specs/009-elements/step-number.md), outlined.
      k.shape('step', cx - d / 2, cy - d / 2, d, d, {
        label: `${i + 1}`,
        textBold: true,
        chipLook: 'outline',
      }),
    );
  });
  // The key: each idea's number and name.
  const keyX = beside ? plotW + u * 8 : 0;
  const keyY = beside ? top : top + plotH + u * 6;
  const keyW = beside ? W - keyX : W;
  const kCols = beside ? 1 : keyCols;
  const kRowH = beside ? Math.min(u * 11, room / IDEAS.length) : keyRowH;
  const colW = keyW / kCols;
  const kd = Math.min(u * 6, kRowH * 0.8);
  const perCol = Math.ceil(IDEAS.length / kCols);
  IDEAS.forEach(([name], i) => {
    const x = keyX + Math.floor(i / perCol) * colW;
    const y = keyY + (i % perCol) * kRowH;
    const keyText: Partial<TextElement> = { textAlignY: 'middle' };
    els.push(
      k.shape('step', x, y + (kRowH - kd) / 2, kd, kd, {
        label: `${i + 1}`,
        textBold: true,
        chipLook: 'outline',
      }),
      k.text(x + kd + u * 3, y, colW - kd - u * 4, kRowH, name, keyText),
    );
  });
  return els;
}

export const buildEffortImpact = (b: LayoutBox) => effortImpact(kit(b));
