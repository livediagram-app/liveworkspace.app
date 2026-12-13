// The figure layouts (docs/specs/007-editor/pages-mode.md "Layouts"): a pictogram and a
// ranking. Same contract as page-layouts.ts: the page's content box in, uncoloured
// elements out, a tall page stacking and a wide one setting side by side. Each figure ends in the
// source line its numbers owe.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';
import { SOURCE_H, sourceLine } from './page-layout-parts';

// The room a source line takes at the page's foot, with the gap above it.
const FOOT = SOURCE_H + 4;

// How many of the ten people the pictogram fills, and the faintness of the rest.
const PICTOGRAM_FILLED = 7;
const PICTOGRAM_FAINT = 0.3;

function pictogram(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'How we read the news', 'A survey of 2,000 adults.');
  const caption = 'read the news on their phone before they get out of bed.';
  const source = sourceLine(k, 'Source: say who you asked, and when.');
  const bottom = H - u * FOOT;
  // Ten people, five across and two down, centred in their box: the first seven filled. Where the
  // box is taller than the two rows need, the rows part (up to half a row more) to take it up.
  const people = (x: number, y: number, w: number, h: number) => {
    const cell = Math.min(w / 5, h / 2);
    const rowH = Math.min(h / 2, cell * 1.5);
    const icon = cell * 0.82;
    const gx = x + (w - cell * 5) / 2;
    const gy = y + (h - rowH * 2) / 2;
    return Array.from({ length: 10 }, (_, i) =>
      k.shape(
        'icon',
        gx + (i % 5) * cell + (cell - icon) / 2,
        gy + Math.floor(i / 5) * rowH + (rowH - icon) / 2,
        icon,
        icon,
        i < PICTOGRAM_FILLED ? { iconId: 'user' } : { iconId: 'user', opacity: PICTOGRAM_FAINT },
      ),
    );
  };
  if (k.wide) {
    const colW = W * 0.4;
    const figH = u * 30;
    const capH = u * 22;
    const y = head.top + Math.max(0, (bottom - head.top - figH - capH - u * 4) / 2);
    const gridX = colW + u * 8;
    return [
      ...head.els,
      k.title(0, y, colW, figH, '7 in 10'),
      k.text(0, y + figH + u * 4, colW, capH, caption, { textSize: 'lg' }),
      ...people(gridX, head.top, W - gridX, bottom - head.top),
      source,
    ];
  }
  // Not much taller than wide (a square, a 4:5 post): the figure and its caption side by side in
  // a row, the people filling the room under it.
  if (H < W * 1.3) {
    const figH = u * 22;
    const gridY = head.top + figH + u * 6;
    return [
      ...head.els,
      k.title(0, head.top, W * 0.45, figH, '7 in 10'),
      k.text(W * 0.5, head.top, W * 0.5, figH, caption, { textSize: 'lg', textAlignY: 'middle' }),
      ...people(0, gridY, W, bottom - gridY),
      source,
    ];
  }
  // The figure and its caption together, the people filling the room under them. A long page (a
  // story) sets the caption at the foot instead, so the people sit centred between the two.
  const figH = u * 30;
  const capH = u * 14;
  if (H > W * 1.6) {
    const gridY = head.top + figH + u * 4;
    return [
      ...head.els,
      k.title(0, head.top, W, figH, '7 in 10'),
      ...people(0, gridY, W, bottom - capH - u * 4 - gridY),
      k.text(0, bottom - capH, W, capH, caption, { textSize: 'lg' }),
      source,
    ];
  }
  const gridY = head.top + figH + capH + u * 6;
  return [
    ...head.els,
    k.title(0, head.top, W, figH, '7 in 10'),
    k.text(0, head.top + figH + u * 2, W, capH, caption, { textSize: 'lg' }),
    ...people(0, gridY, W, bottom - gridY),
    source,
  ];
}

const RANKS = [
  ['Dark mode', 92],
  ['Templates', 81],
  ['Live cursors', 74],
  ['PDF export', 60],
  ['Comments', 48],
] as const;

function ranking(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Most loved features', 'What 1,200 people voted for.');
  // The rows share the page down to the source line.
  const rowH = (H - u * FOOT - head.top) / RANKS.length;
  const d = Math.min(u * 12, rowH * 0.7);
  const textX = d + u * 5;
  const valueW = u * 14;
  const max = Math.max(...RANKS.map(([, v]) => v));
  return [
    ...head.els,
    ...RANKS.flatMap(([name, value], i) => {
      const y = head.top + i * rowH;
      // The rank: a Step number (docs/specs/009-elements/step-number.md) in the theme's accent.
      const disc = k.shape('step', 0, y, d, d, {
        label: `${i + 1}`,
        textBold: true,
        chipLook: 'solid',
      });
      // Wide: the name beside its bar on one line. Tall: the name over its bar.
      const nameW = k.wide ? W * 0.24 : W - textX;
      const barX = k.wide ? textX + nameW : textX;
      const barH = Math.min(u * 6, d * 0.5);
      const barY = k.wide ? y + (d - barH) / 2 : y + Math.min(u * 8, d * 0.6);
      const barW = ((W - barX - valueW - u * 3) * value) / max;
      return [
        disc,
        k.text(textX, y, nameW, k.wide ? d : u * 7, name, {
          textSize: 'lg',
          textBold: true,
          textAlignY: k.wide ? 'middle' : 'top',
        }),
        k.shape('square', barX, barY, barW, barH, { label: '', borderRadius: 'full' }),
        k.text(barX + barW + u * 3, barY + barH / 2 - u * 4, valueW, u * 8, `${value}%`, {
          textSize: 'lg',
          textAlignY: 'middle',
        }),
      ];
    }),
    sourceLine(k, 'Source: say who voted, and when.'),
  ];
}

export const buildPictogram = (b: LayoutBox) => pictogram(kit(b));
export const buildRanking = (b: LayoutBox) => ranking(kit(b));
