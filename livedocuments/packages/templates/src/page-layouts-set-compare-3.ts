// Compare layouts, part three (docs/specs/007-editor/pages-mode.md "Layouts"): Three
// Options. Same contract as page-layouts.ts: the page's content box in,
// uncoloured elements out, in proportions of the box so each fits every size and orientation; a
// wide page sets things side by side where a stack would be squashed.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';
import { CROSS_ROSE, iconRow, TICK_GREEN } from './page-layout-parts';

const CENTRED = { textAlignX: 'center' } as const;

// ── Three Options ───────────────────────────────────────────────────────

// Each option: its letter, its name, what it costs and takes, two points for it and one against.
const OPTIONS = [
  [
    'A',
    'Sell online',
    '£20k · 3 months',
    ['Reaches the whole country', 'Open all hours'],
    'Delivery eats the margin',
  ],
  [
    'B',
    'Open a second shop',
    '£90k · 9 months',
    ['Our customers asked for it', 'Doubles the walk-ins'],
    'A big lease to sign',
  ],
  [
    'C',
    'Supply local cafés',
    '£8k · 6 weeks',
    ['Steady weekly orders', 'Uses the ovens at night'],
    'Lower price per loaf',
  ],
] as const;
// The option the page recommends: its card is drawn heavier and badged.
const RECOMMENDED = 0;

function threeOptions(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  // A page clearly taller than wide has room for a lead line.
  const head =
    H > W * 1.2
      ? heading(k, 'Where do we grow next?', 'Three options for the bakery.')
      : heading(k, 'Where do we grow next?');
  const badgeW = u * 30;
  const badgeH = u * 7;
  const top = head.top + badgeH / 2;
  const gap = u * 4;
  const pad = u * 4;
  const discD = u * 9;
  const els: Element[] = [...head.els];
  const badge = (x: number, y: number) =>
    k.shape('stadium', x, y, badgeW, badgeH, {
      label: 'Recommended',
      textBold: true,
      strokeWidth: 'thick',
    });
  // An option's points: two ticks for it and a cross against it, a row each.
  const points = (
    x: number,
    y: number,
    w: number,
    rowH: number,
    pros: readonly string[],
    con: string,
  ) =>
    [
      ...pros.map((p) => [p, 'check', TICK_GREEN] as const),
      [con, 'x', CROSS_ROSE] as const,
    ].flatMap(([line, iconId, color], i) =>
      iconRow(k, x, y + i * rowH, w, u * 5, iconId, line, { iconColor: color, lineH: rowH }),
    );
  const disc = (x: number, y: number, letter: string) =>
    k.shape('circle', x, y, discD, discD, {
      label: letter,
      textBold: true,
      textSize: 'lg',
      strokeWidth: 'thick',
    });
  const card = (x: number, y: number, w: number, h: number, i: number) =>
    k.shape('square', x, y, w, h, {
      label: '',
      borderRadius: 'lg',
      strokeWidth: i === RECOMMENDED ? 'extra-thick' : 'thin',
    });
  const bold = { textBold: true, textAlignY: 'middle' } as const;
  // Three across where each column keeps a useful width: the letter, the name, what it costs,
  // an image, then the points.
  if (W >= H * 0.8) {
    const cardW = (W - gap * 2) / 3;
    const cardH = H - top;
    const innerW = cardW - pad * 2;
    const pointH = u * 9;
    OPTIONS.forEach(([letter, name, cost, pros, con], i) => {
      const x = i * (cardW + gap);
      const y = top + pad;
      const nameY = y + discD + u * 3;
      const costY = nameY + u * 12;
      const imgY = costY + u * 8;
      const pointsY = top + cardH - pad - 3 * pointH;
      els.push(
        card(x, top, cardW, cardH, i),
        disc(x + pad, y, letter),
        k.text(x + pad, nameY, innerW, u * 12, name, { textSize: 'lg', textBold: true }),
        k.text(x + pad, costY, innerW, u * 6, cost, bold),
        k.image(x + pad, imgY, innerW, pointsY - u * 3 - imgY),
        ...points(x + pad, pointsY, innerW, pointH, pros, con),
      );
      if (i === RECOMMENDED) els.push(badge(x + (cardW - badgeW) / 2, top - badgeH / 2));
    });
    return els;
  }
  // Three cards down the page: the image at the left with what it costs under it; the letter
  // and the name, then the points, beside it.
  const cardH = (H - top - gap * 2) / 3;
  OPTIONS.forEach(([letter, name, cost, pros, con], i) => {
    const y = top + i * (cardH + gap);
    const imgW = W * 0.3;
    const costH = u * 7;
    const textX = pad + imgW + u * 5;
    const textW = W - pad - textX;
    const pointsY = y + pad + discD + u * 3;
    const pointH = (y + cardH - pad - pointsY) / 3;
    els.push(
      card(0, y, W, cardH, i),
      k.image(pad, y + pad, imgW, cardH - pad * 2 - costH - u),
      k.text(pad, y + cardH - pad - costH, imgW, costH, cost, { ...bold, ...CENTRED }),
      disc(textX, y + pad, letter),
      k.text(textX + discD + u * 3, y + pad, textW - discD - u * 3, discD, name, {
        textSize: 'lg',
        ...bold,
      }),
      ...points(textX, pointsY, textW, pointH, pros, con),
    );
    if (i === RECOMMENDED) els.push(badge(W - pad - badgeW, y - badgeH / 2));
  });
  return els;
}

export const buildThreeOptions = (b: LayoutBox) => threeOptions(kit(b));
