// Slide copies of infographic layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Work Tracker 1728): the
// slide catalogue's own builders for its Data and Detail layouts, copied from the infographic ones they began as so each
// mode owns its layouts and a change to one never moves the other. Each stays until its category's card rebuilds it.
import {
  createTable,
  type Element,
  type TableCellStyle,
  type TextElement,
} from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';
import { CROSS_ROSE, SOURCE_H, sourceLine, TICK_GREEN } from './page-layout-parts';

function comparison(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Before and after', 'What changed when we switched.');
  const gap = u * 6;
  const colW = (W - gap) / 2;
  const verdictH = u * 18;
  const rowsTop = head.top + u * 18;
  // The rows share the column down to the verdict, their type growing with the room.
  const rowH = (H - verdictH - u * 6 - rowsTop) / 3;
  const icon = Math.min(u * 10, rowH * 0.6);
  const lineSize = rowH > u * 24 ? 'lg' : 'md';
  const column = (x: number, title: string, iconId: string, lines: string[]) => [
    k.shape('square', x, head.top, colW, u * 12, {
      label: title,
      textBold: true,
      textSize: 'lg',
      borderRadius: 'md',
    }),
    ...lines.flatMap((line, i) => {
      const y = rowsTop + i * rowH;
      return [
        k.shape('icon', x, y, icon, icon, { iconId }),
        k.text(x + icon + u * 4, y, colW - icon - u * 4, rowH - u * 2, line, {
          textSize: lineSize,
        }),
      ];
    }),
  ];
  return [
    ...head.els,
    ...column(0, 'Before', 'clock', [
      'Hours of manual work',
      'Data in five places',
      'Answers next week',
    ]),
    ...column(colW + gap, 'After', 'check-circle', [
      'Done in minutes',
      'One source of truth',
      'Answers right now',
    ]),
    k.callout(0, H - verdictH, W, verdictH, {
      pageTitle: 'The verdict',
      label: 'Sum up the difference in one sentence.',
      textSize: 'md',
    }),
  ];
}

// The room a source line takes at the page's foot, with the gap above it.
const FOOT = SOURCE_H + 4;

// Each slice: its name, its share and how many points it moved on last year.
const SHARES = [
  ['Oat', 41, 6],
  ['Almond', 24, -2],
  ['Soy', 17, -3],
  ['Coconut', 11, -1],
  ['Other', 7, 0],
] as const;

// The chart's own geometry (chart-frame.ts, chart-marks.ts): a bottom legend takes up to a
// third of the box's height, capped at 72px, and the ring's hole is 0.55 of a radius that is
// 0.43 of the plot's short side. The figure in the hole is placed from these.
const LEGEND_SHARE = 0.32;

const LEGEND_MAX_PX = 72;

const RING_RADIUS = 0.43;

const RING_HOLE = 0.55;

function shareTable(k: Kit, x: number, y: number, w: number, h: number): Element {
  const points = (n: number) =>
    n === 0 ? 'No change' : `${n > 0 ? '+' : ''}${n} ${Math.abs(n) === 1 ? 'pt' : 'pts'}`;
  const cells = [
    ['Milk', 'Share', 'vs 2025'],
    ...SHARES.map(([name, share, moved]) => [name, `${share}%`, points(moved)]),
  ];
  // The leader's row bold, and each change green when it grew and rose when it shrank.
  const cellStyles: (TableCellStyle | null)[][] = cells.map((row, r) =>
    row.map((_, c) => {
      if (r === 0) return { bold: true };
      const moved = SHARES[r - 1]![2];
      if (c === 2 && moved !== 0) {
        return { textColor: moved > 0 ? TICK_GREEN : CROSS_ROSE, bold: true };
      }
      return r === 1 ? { bold: true } : null;
    }),
  );
  return {
    ...createTable(0, 0),
    x: Math.round(k.box.x + x),
    y: Math.round(k.box.y + y),
    width: Math.round(w),
    height: Math.round(h),
    cells,
    cellStyles,
    // The header bold by cell style rather than a header band, which a dark page inks unreadably.
    headerRow: false,
    zebra: true,
    textSize: 'lg',
  };
}

function marketShare(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Oat rules the milk aisle', 'UK plant milk sales by volume, 2026.');
  const bottom = H - u * FOOT;
  const source = sourceLine(k, 'Source: retail sales panel, 52 weeks to September 2026.');
  // The doughnut and its key, the leader's share set in the hole.
  const doughnut = (x: number, y: number, w: number, h: number): Element[] => {
    const plotH = h - Math.min(h * LEGEND_SHARE, LEGEND_MAX_PX);
    const hole = Math.min(w, plotH) * RING_RADIUS * RING_HOLE;
    const cx = x + w / 2;
    const cy = y + plotH / 2;
    const figW = hole * 1.3;
    const figH = hole * 0.62;
    const capH = Math.min(u * 7, hole * 0.4);
    return [
      k.shape('pie-chart', x, y, w, h, {
        chartVariant: 'doughnut',
        pieSlices: SHARES.map(([label, value]) => ({ label, value })),
        chartLegend: true,
        chartLegendPosition: 'bottom',
      }),
      {
        ...figureTitle(k, cx - figW / 2, cy - (figH + capH) / 2, figW, figH, '41%'),
        textAlignX: 'center',
      },
      k.text(cx - figW / 2, cy - (figH + capH) / 2 + figH, figW, capH, 'is oat', {
        textAlignX: 'center',
        textAlignY: 'middle',
      }),
    ];
  };
  const insight = (x: number, y: number, w: number, h: number) =>
    k.callout(x, y, w, h, {
      pageTitle: 'The story',
      label: 'Oat took six points in a year, most of them from soy.',
      textSize: 'md',
    });
  if (k.wide) {
    // The doughnut on the left; the table and the story share the right, foot to foot.
    const chartW = W * 0.46;
    const colX = chartW + u * 8;
    const colW = W - colX;
    const calloutH = u * 24;
    const tableH = bottom - head.top - calloutH - u * 5;
    return [
      ...head.els,
      ...doughnut(0, head.top, chartW, bottom - head.top),
      shareTable(k, colX, head.top, colW, tableH),
      insight(colX, bottom - calloutH, colW, calloutH),
      source,
    ];
  }
  // Tall: the doughnut over the table, the story under it where the page has the room.
  const tableH = u * 8 * (SHARES.length + 1);
  const calloutH = u * 22;
  const room = bottom - head.top;
  const withCallout = room - tableH - calloutH - u * 10 > room * 0.38;
  const chartH = room - tableH - u * 5 - (withCallout ? calloutH + u * 5 : 0);
  const els: Element[] = [
    ...head.els,
    ...doughnut(0, head.top, W, chartH),
    shareTable(k, 0, head.top + chartH + u * 5, W, tableH),
  ];
  if (withCallout) els.push(insight(0, bottom - calloutH, W, calloutH));
  els.push(source);
  return els;
}

// A figure fitted to its box with room to spare: the headline's fit reckons on a mean glyph,
// and a figure's wide digits and capitals (£2.4M) need more, so it is fitted to a narrower box.
const FIGURE_FIT = 0.8;

function figureTitle(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
): TextElement {
  return { ...k.title(x, y, w * FIGURE_FIT, h, label), width: Math.round(w) };
}

export const slideComparison = (b: LayoutBox): Element[] => comparison(kit(b));
export const slideMarketShare = (b: LayoutBox): Element[] => marketShare(kit(b));
