// Slide copies of infographic layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Work Tracker 1728): the
// slide catalogue's own builders for its Data layouts, copied from the infographic ones they began as so each
// mode owns its layouts and a change to one never moves the other. Each stays until its category's card rebuilds it.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';
import { CROSS_ROSE, SOURCE_H, sourceLine, TICK_GREEN } from './page-layout-parts';
import { figureTitle } from './page-layouts-set-data-2';

function bigNumber(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const body = 'Show the one figure that matters, then say here what it means and why it moved.';
  if (k.wide) {
    return [
      k.title(0, H * 0.18, W * 0.5, H * 0.42, '73%'),
      k.text(0, H * 0.64, W * 0.45, u * 10, 'of teams now ship every week', {
        textSize: 'lg',
        textBold: true,
      }),
      k.text(W * 0.55, H * 0.22, W * 0.45, H * 0.42, body, { textSize: 'lg' }),
      k.shape('progress-bar', W * 0.55, H * 0.7, W * 0.45, u * 5, { progress: 73 }),
      source(k),
    ];
  }
  return [
    k.title(0, H * 0.14, W, H * 0.26, '73%'),
    k.text(0, H * 0.43, W, u * 10, 'of teams now ship every week', {
      textSize: 'lg',
      textBold: true,
    }),
    k.text(0, H * 0.53, W * 0.85, H * 0.18, body, { textSize: 'lg' }),
    k.shape('progress-bar', 0, H * 0.78, W, u * 5, { progress: 73 }),
    source(k),
  ];
}

// The line an infographic owes its numbers: where they came from, at the foot of the page.
function source(k: Kit, label = 'Source: say where these numbers come from, and when.'): Element {
  return k.text(0, k.box.height - k.u * 6, k.box.width, k.u * 6, label);
}

function keyStats(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'The year in numbers', 'Twelve months, six numbers.');
  const rowH = u * 18;
  const row = (y: number, stats: [string, string][]) =>
    k.shape('stat-row', 0, y, W, rowH, {
      borderRadius: 'md',
      stats: stats.map(([value, caption]) => ({ value, caption })),
    });
  const calloutH = u * 20;
  const rowsEnd = head.top + 2 * rowH + u * 4;
  const chartRoom = H - calloutH - u * 8 - rowsEnd;
  const els: Element[] = [
    ...head.els,
    row(head.top, [
      ['12k', 'Customers'],
      ['94%', 'Would recommend'],
      ['3.2x', 'Growth'],
    ]),
    row(head.top + rowH + u * 4, [
      ['48', 'Countries'],
      ['1.4M', 'Orders'],
      ['24/7', 'Support'],
    ]),
  ];
  // A trend between the figures and the takeaway, where the page has room for one.
  if (chartRoom > u * 24) {
    els.push(
      k.shape('line-chart', 0, rowsEnd + u * 4, W, chartRoom, {
        lineCategories: ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'],
        lineSeries: [{ name: 'Customers', values: [3, 4.2, 5.8, 7.1, 9.6, 12] }],
        chartLegend: false,
      }),
    );
  }
  els.push(
    k.callout(0, H - calloutH, W, calloutH, {
      pageTitle: 'Takeaway',
      label: 'Say what the numbers mean in one or two sentences.',
      textSize: 'md',
    }),
  );
  return els;
}

function chartStory(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'What the data says', 'Four quarters of steady growth.');
  const bars = (w: number, h: number, x: number, y: number) =>
    k.shape('bar-chart', x, y, w, h, {
      pieSlices: [
        { label: 'Q1', value: 32 },
        { label: 'Q2', value: 45 },
        { label: 'Q3', value: 51 },
        { label: 'Q4', value: 68 },
      ],
      chartLegend: false,
      // Values name each column under its baseline, which the legend would otherwise do.
      chartValues: true,
    });
  const ring = (side: number, x: number, y: number) =>
    k.shape('progress-ring', x, y, side, side, { progress: 68, label: '68%', textSize: 'lg' });
  const takeaways = [
    ['trending-up', 'Revenue grew every quarter.'],
    ['users', 'Most growth came from referrals.'],
    ['target', 'Next: hit 80% by Q2.'],
  ] as const;
  const rows = (x: number, y: number, w: number, h: number) => {
    const rowH = h / takeaways.length;
    const icon = Math.min(u * 8, rowH * 0.7);
    return takeaways.flatMap(([iconId, line], i) => {
      const ry = y + i * rowH;
      return [
        k.shape('icon', x, ry, icon, icon, { iconId }),
        k.text(x + icon + u * 3, ry, w - icon - u * 3, rowH, line),
      ];
    });
  };
  // A caption names the chart; the source line sits at the foot.
  const capH = u * 8;
  const foot = u * 9;
  const caption = (x: number, y: number, w: number) =>
    k.text(x, y, w, capH, 'Revenue by quarter, £k', { textBold: true });
  const avail = H - head.top - foot;
  if (k.wide) {
    const chartW = W * 0.58;
    const sideW = W - chartW - u * 6;
    const side = Math.min(sideW, avail * 0.45);
    const restY = head.top + side + u * 6;
    return [
      ...head.els,
      caption(0, head.top, chartW),
      bars(chartW, avail - capH, 0, head.top + capH),
      ring(side, chartW + u * 6, head.top),
      ...rows(chartW + u * 6, restY, sideW, head.top + avail - restY),
      source(k),
    ];
  }
  const chartH = (avail - capH) * 0.55;
  const lowerY = head.top + capH + chartH + u * 6;
  const side = Math.min(W * 0.38, head.top + avail - lowerY);
  return [
    ...head.els,
    caption(0, head.top, W),
    bars(W, chartH, 0, head.top + capH),
    ring(side, 0, lowerY),
    ...rows(side + u * 6, lowerY, W - side - u * 6, side),
    source(k),
  ];
}

// The room a source line takes at the page's foot, with the gap above it.
const FOOT = SOURCE_H + 4;

// Each metric: its name, the figure, the change and whether that change is good news, the
// icon the change reads by, and the six months its sparkline runs over.
const KPIS = [
  ['Revenue', '£2.4M', '+18%', true, 'trending-up', [1.5, 1.7, 1.6, 1.9, 2.1, 2.4]],
  ['Active users', '86k', '+9%', true, 'trending-up', [64, 69, 71, 75, 80, 86]],
  ['Churn', '2.1%', '-0.4 pts', true, 'trending-down', [3.1, 2.9, 2.8, 2.5, 2.3, 2.1]],
  ['Support tickets', '1,240', '+6%', false, 'trending-up', [980, 1010, 1100, 1060, 1180, 1240]],
] as const;

function kpiDashboard(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Q3 at a glance', 'Four numbers we steer by, against Q2.');
  // Four across on a wide page, one per row on a long one (a story), else two by two.
  const cols = W >= H * 1.3 ? 4 : H > W * 1.6 ? 1 : 2;
  const rows = KPIS.length / cols;
  const gap = u * 4;
  const cardW = (W - gap * (cols - 1)) / cols;
  const cardH = (H - u * FOOT - head.top - gap * (rows - 1)) / rows;
  const pad = u * 4;
  const longest = KPIS.map(([, f]) => f).reduce((a, b) => (b.length > a.length ? b : a));
  // A card much wider than tall sets its figure beside the sparkline, else over it.
  const beside = cardW > cardH * 1.5;
  return [
    ...head.els,
    ...KPIS.flatMap(([name, figure, change, good, icon, spark], i) => {
      const x = (i % cols) * (cardW + gap);
      const y = head.top + Math.floor(i / cols) * (cardH + gap);
      const innerW = cardW - 2 * pad;
      const innerH = cardH - 2 * pad;
      const textW = beside ? innerW * 0.48 : innerW;
      const nameH = u * 6;
      const figH = Math.min(u * 16, (beside ? innerH : innerH * 0.5) - nameH - u * 8);
      const deltaY = y + pad + nameH + figH + u * 1;
      const iconS = u * 5;
      const colour = good ? TICK_GREEN : CROSS_ROSE;
      const sparkX = beside ? x + pad + textW + u * 4 : x + pad;
      const sparkY = beside ? y + pad : deltaY + u * 8;
      const sparkW = beside ? innerW - textW - u * 4 : innerW;
      const sparkH = beside ? innerH : y + cardH - pad - sparkY;
      return [
        k.shape('square', x, y, cardW, cardH, { borderRadius: 'lg', label: '' }),
        k.text(x + pad, y + pad, textW, nameH, name, { textBold: true }),
        // Every card's figure the same size: fitted as the longest, then given its own.
        { ...figureTitle(k, x + pad, y + pad + nameH, textW, figH, longest), label: figure },
        k.shape('icon', x + pad, deltaY + u * 0.5, iconS, iconS, {
          iconId: icon,
          strokeColor: colour,
        }),
        k.text(x + pad + iconS + u * 2, deltaY, textW - iconS - u * 2, u * 6, change, {
          textColor: colour,
          textBold: true,
          textAlignY: 'middle',
        }),
        k.shape('line-chart', sparkX, sparkY, sparkW, sparkH, {
          chartVariant: 'area',
          chartLegend: false,
          lineCategories: ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'],
          lineSeries: [{ name, values: [...spark] }],
        }),
      ];
    }),
    sourceLine(k, 'Source: finance and product analytics, July to September 2026.'),
  ];
}

export const slideBigNumber = (b: LayoutBox): Element[] => bigNumber(kit(b));
export const slideKeyStats = (b: LayoutBox): Element[] => keyStats(kit(b));
export const slideChartStory = (b: LayoutBox): Element[] => chartStory(kit(b));
export const slideKpiDashboard = (b: LayoutBox): Element[] => kpiDashboard(kit(b));
