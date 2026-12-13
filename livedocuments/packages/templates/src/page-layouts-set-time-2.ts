// The Time infographic layouts built for Work Tracker 1746 (docs/specs/007-editor/pages-mode.md "Time infographics"):
// the pages that show when things happen (a history, a plan in horizons, a project week by week, a countdown, dates for
// a diary, a month of events, a project's phases), each led by one thing. Pure builders on the page kit, the tall-page
// parts (page-layout-tall-kit.ts), the Content set's stacking parts and the Time slides' markers (slide-layout-kit.ts),
// laid out in units of the page's short side, so a tall page, a square and a landscape page each get their own
// arrangement; never shared with a slide builder. Each sets its type as large as its rows allow (`largest`) and spreads
// its rows over the room that is left, so no band of empty page opens on a square or a landscape page. This file holds
// the set's shared parts, Timeline and Roadmap; -time-3.ts and -time-4.ts the rest, -time.ts Phases and the catalogue.
import { textWordsWidth, type Element, type TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  accentShape,
  hairline,
  labelPx,
  muted,
  outlined,
  tagPill,
  uprightHairline,
} from './slide-layout-kit';
import { bold, header, shapeOf, type } from './page-layout-tall-kit';
import { below, block, intro, panel } from './page-layouts-set-content';
import { figure, largest } from './page-layouts-set-highlights';

// Room kept under spread rows: their boxes are rounded to whole pixels, which may add a pixel or two.
const SPREAD_SPARE = 3;

/** The gap that spreads `slots` gaps over what is left of `room` once `used` is laid out at `min` gaps: at least
 *  `min`, so rows fill their room rather than leave a band of empty page under them. */
export const spread = (room: number, used: number, slots: number, min: number) =>
  slots > 0 ? Math.max(min, min + (room - SPREAD_SPARE - used) / slots) : min;

/** Whether each word of a text fits its box's width on a line of its own: the canvas breaks a word too long for its
 *  line between its letters rather than wrap it, so a large name in a narrow block is set no larger than its longest
 *  word allows. */
export const wordsFit = (el: TextElement) =>
  (el.label ?? '').split(/\s+/).every((word) => textWordsWidth({ ...el, label: word }) <= el.width);

/** The intro every Time page opens with under its header line: the title set large and the quiet lead. On a square
 *  the title is a step smaller; a page clearly taller than A4's content (roomy) a step larger. */
export function timeIntro(k: Kit, w: number, title: string, lead: string) {
  const { u } = k;
  const shape = shapeOf(k);
  const roomy = k.box.height / u >= 140;
  const units = shape === 'tall' ? (roomy ? 7.6 : 7) : shape === 'square' ? 6.2 : 6;
  return intro(k, 0, u * 11, w, title, units, lead, shape === 'tall' ? 3.5 : 3.2);
}

// ---------- Timeline: a history up to now, the years down a rail.

export const HISTORY = {
  header: ['Saltwell Lido · Our story', '1936 to 2026'] as const,
  title: 'Ninety summers at Saltwell Lido',
  lead: 'Built by the town, saved by its swimmers, still open every morning at six.',
  milestones: [
    ['1936', 'Opened by the mayor', 'Eight hundred people swam on the first day.'],
    ['1962', 'A heated pool', 'Swimming in April for the first time.'],
    ['1989', 'Closed by the council', 'Too costly to repair, they said.'],
    ['1994', 'Saved by its swimmers', 'A trust raised £400,000 in two years.'],
    ['2012', 'Heated by the sun', 'Solar panels on the changing rooms’ roof.'],
    ['2026', 'Ninety summers', 'Forty thousand swims a year, and counting.'],
  ] as const,
  figure: ['40,000', 'swims a year at the lido, ninety summers on'] as const,
};

/** The milestones down a rail from `y` to `end`, at the largest type up to `units` they fit at, spread over the room:
 *  each its year in bold display type (quieter, the latest in full ink), a ring on the rail (the latest an accent disc),
 *  its name in bold and a quiet line, the rail hairline segments between the rings. */
function historyRail(k: Kit, x: number, y: number, w: number, end: number, units: number) {
  const { u } = k;
  const items = HISTORY.milestones;
  const last = items.length - 1;
  const minGap = u * 2.5;
  const measure = (at: number) => {
    const yearW = u * at * 1.6 * 2.75;
    const railX = x + yearW + u * 3.5;
    const tx = railX + u * 4.5;
    const tw = x + w - tx;
    const nameLine = block(k, tx, 0, tw, 'A', bold(k, at)).height;
    const rows = items.map(([year, name, note], i) => {
      const yr = block(k, x, 0, yearW, year, bold(k, at * 1.6));
      // The name's first line sits level with the year's middle.
      const off = Math.max(0, (yr.height - nameLine) / 2);
      const nm = block(k, tx, 0, tw, name, bold(k, at));
      const nt = muted(block(k, tx, 0, tw, note, type(k, at * 0.85)));
      return {
        yr: i === last ? yr : muted(yr),
        nm,
        nt,
        off,
        h: Math.max(yr.height, off + nm.height + nt.height),
      };
    });
    return { rows, railX, used: rows.reduce((s, r) => s + r.h, 0) };
  };
  const at = largest(units, units * 0.6, (a) => measure(a).used + minGap * last <= end - y);
  const { rows, railX, used } = measure(at);
  const gap = spread(end - y, used + minGap * last, last, minGap);
  const els: Element[] = [];
  const rings: { cy: number; d: number }[] = [];
  let ry = y;
  rows.forEach((r, i) => {
    const latest = i === last;
    const d = u * at * (latest ? 1.05 : 0.72);
    const cy = ry + r.yr.height / 2;
    els.push(
      { ...r.yr, y: Math.round(k.box.y + ry) },
      { ...r.nm, y: Math.round(k.box.y + ry + r.off) },
      { ...r.nt, y: Math.round(k.box.y + ry + r.off + r.nm.height) },
      // The ring follows its words, so the name never reads as a bullet's dot to the text slots.
      latest
        ? accentShape(k, 'circle', railX - d / 2, cy - d / 2, d, d, { strokeWidth: 'none' })
        : outlined(k, 'circle', railX - d / 2, cy - d / 2, d, d, { strokeWidth: 'medium' }),
    );
    rings.push({ cy, d });
    ry += r.h + gap;
  });
  // The rail: a hairline from each ring down to the next, so it never runs through one.
  for (let i = 0; i < last; i += 1) {
    const from = rings[i]!.cy + rings[i]!.d / 2 + u * 1;
    const to = rings[i + 1]!.cy - rings[i + 1]!.d / 2 - u * 1;
    els.push(uprightHairline(k, railX - u * 0.09, from, to - from));
  }
  return els;
}

/** Timeline: a header line, the title and a lead, and six milestones down a rail; on a landscape page the title, lead
 *  and a figure that sums the story up down the left, the rail down the right. */
export function timelinePage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = header(k, ...HISTORY.header);
  if (shapeOf(k) === 'wide') {
    const colW = W * 0.36;
    // The title set larger over three lines, so the column reads as the page's opening down to the figure.
    const head = intro(k, 0, u * 11, colW, HISTORY.title, 7.4, HISTORY.lead, 3.4);
    const cap = muted(block(k, 0, 0, colW, HISTORY.figure[1], type(k, 3)));
    const capY = H - cap.height;
    const fig = figure(k, 0, 0, colW, HISTORY.figure[0], 10);
    const figY = capY - fig.height;
    const rx = colW + u * 8;
    return [
      ...top,
      ...head.els,
      hairline(k, 0, figY - u * 3, colW),
      { ...fig, y: Math.round(k.box.y + figY) },
      { ...cap, y: Math.round(k.box.y + capY) },
      ...historyRail(k, rx, u * 11, W - rx, H, 4.2),
    ];
  }
  if (shapeOf(k) === 'square') {
    // A square drops the lead, so the six milestones keep their size.
    const title = block(k, 0, u * 11, W, HISTORY.title, bold(k, 6.2));
    return [...top, title, ...historyRail(k, 0, below(k, title) + u * 5, W, H, 4.2)];
  }
  const head = timeIntro(k, W, HISTORY.title, HISTORY.lead);
  return [
    ...top,
    ...head.els,
    ...historyRail(k, 0, head.bottom + u * 6, W, H, H / u >= 140 ? 5.2 : 4.8),
  ];
}

// ---------- Roadmap: a plan in horizons, no fixed dates.

type Horizon = readonly [string, string, readonly (readonly [string, string])[]];

export const ROADMAP = {
  header: ['Tandem · Product roadmap', 'No fixed dates'] as const,
  title: 'Shared lists first, then the web',
  lead: 'What we are building, in the order we will build it. Dates come once work starts.',
  horizons: [
    [
      'NOW',
      'Building now',
      [
        ['Shared shopping lists', 'Add and tick off items together, live'],
        ['Reminders by place', 'A nudge when you reach the shop'],
        ['Faster sync', 'Changes land in under a second'],
      ],
    ],
    [
      'NEXT',
      'In the next few months',
      [
        ['Tandem on the web', 'Plan the week from a laptop'],
        ['Calendar import', 'Bring in Google and Outlook'],
        ['Kids’ accounts', 'Chores and pocket money'],
      ],
    ],
    [
      'LATER',
      'Later this year',
      [
        ['Android widgets', ''],
        ['Meal planner', ''],
        ['Family photo wall', ''],
      ],
    ],
  ] as readonly Horizon[],
};

const TONES = ['accent', 'tint', 'outline'] as const;
// A page at least this many times taller than wide stacks its horizons; a shorter one sets them in columns.
const STACK_FROM = 1.32;

/** One horizon from (x, y) across `w`: its pill (Now solid, Next tinted, Later outlined) and when it means, then its
 *  items `gap` apart, each over a hairline, its name in bold (Later's quieter) and its line. `side` sets the pill and
 *  when down a narrow column at the left and the items beside them (a tall page); else when under the pill and the
 *  items under them (a column). Returns
 *  them and where they end. */
function horizon(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  units: number,
  gap: number,
  side = false,
  row = false,
) {
  const { u } = k;
  const [name, when, items] = ROADMAP.horizons[i]!;
  const pillH = u * units * 1.8;
  const pillW = u * units * 4.6;
  const sideW = side ? w * 0.3 : 0;
  const pill = tagPill(k, TONES[i]!, x, y, pillW, pillH, name, {
    textSize: labelPx(k, units * 0.72),
  });
  let iy: number;
  let headEnd: number;
  const els: Element[] = [pill];
  if (side) {
    const wh = muted(block(k, x, y + pillH + u * 1.5, sideW - u * 3, when, type(k, units * 0.85)));
    els.push(wh);
    headEnd = below(k, wh);
    iy = y;
  } else {
    // A column: when it means under the pill, then the items.
    const wh = muted(block(k, x, y + pillH + u * 1.5, w, when, type(k, units * 0.85)));
    els.push(wh);
    headEnd = below(k, wh);
    iy = headEnd + gap;
  }
  const ix = x + sideW;
  const iw = w - sideW;
  if ((side || row) && i === 2) {
    // Later, beside its pill (or under it, `row`): its names in a row, each over a hairline, quieter.
    const cw = (iw - u * 4 * (items.length - 1)) / items.length;
    let end = iy;
    items.forEach(([item], c) => {
      const cx = ix + c * (cw + u * 4);
      const nm = muted(block(k, cx, iy + u * 1.8, cw, item, bold(k, units * 0.85)));
      els.push(hairline(k, cx, iy, cw), nm);
      end = Math.max(end, below(k, nm));
    });
    return { els, end: Math.max(end, headEnd) };
  }
  items.forEach(([item, line], r) => {
    const nm = block(k, ix, iy + u * 1.8, iw, item, bold(k, units));
    els.push(hairline(k, ix, iy, iw), i === 2 ? muted(nm) : nm);
    let end = below(k, nm);
    if (line) {
      const l = muted(block(k, ix, end, iw, line, type(k, units * 0.85)));
      els.push(l);
      end = below(k, l);
    }
    iy = end + (r < items.length - 1 ? gap : 0);
  });
  return { els, end: Math.max(iy, headEnd) };
}

/** Roadmap: a header line, the title and a lead, then Now on a soft panel, Next and Later, certainty fading down the
 *  page; a 4:5 post and a landscape page set the three as columns, Now on its panel; a square sets Now and Next side by
 *  side and Later across the foot. */
export function roadmapPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = header(k, ...ROADMAP.header);
  const shape = shapeOf(k);
  // A square drops the lead, so its three columns keep their size.
  const head =
    shape === 'square'
      ? { els: [block(k, 0, u * 11, W, ROADMAP.title, bold(k, 6.2))], bottom: 0 }
      : timeIntro(k, shape === 'wide' ? W * 0.9 : W, ROADMAP.title, ROADMAP.lead);
  const headEnd = shape === 'square' ? below(k, head.els[0] as TextElement) : head.bottom;
  const y0 = headEnd + u * 6;
  // Stacked down a page clearly taller than wide (A4, Letter, a story); in columns on a 4:5 post, a square and a
  // landscape page, where three horizons stacked would not fit.
  const stacked = shape === 'tall' && H >= W * STACK_FROM;
  const pad = u * (stacked ? 4 : 3);
  const minGap = u * 2.5;
  if (shape === 'square') {
    // Now on its panel down the left and Next down the right, then Later across the foot, its pill and when on the left
    // and its names in a row, as on a tall page.
    const colGap = u * 5;
    const lw = (W - colGap) / 2;
    const rx = lw + colGap;
    const parts = (units: number, gap: number) => {
      const now = horizon(k, 0, pad, y0 + pad, lw - 2 * pad, units, gap);
      const next = horizon(k, 1, rx, y0 + pad, W - rx, units, gap);
      const panelEnd = Math.max(now.end, next.end) + pad;
      const later = horizon(k, 2, 0, panelEnd + gap * 2, W, units, gap, true);
      return { els: [...now.els, ...next.els, ...later.els], panelEnd, end: later.end };
    };
    const units = largest(4.6, 2.4, (a) => parts(a, minGap).end <= H - 2);
    // Five gaps: each column's head and the two between its items, and the two over Later.
    const gap = spread(H - 2 - y0, parts(units, minGap).end - y0, 5, minGap);
    const p = parts(units, gap);
    return [...top, ...head.els, panel(k, 0, y0, lw, p.panelEnd - y0), ...p.els];
  }
  if (!stacked) {
    // Three columns, Now's on a soft panel to the page's foot; one gap for all, so their rows line up.
    const colGap = u * 5;
    const cw = (W - colGap * 2) / 3;
    const cols = (units: number, gap: number) =>
      [0, 1, 2].map((i) => {
        const inset = i === 0 ? pad : 0;
        return horizon(k, i, i * (cw + colGap) + inset, y0 + pad, cw - 2 * inset, units, gap);
      });
    const fits = (units: number) =>
      Math.max(...cols(units, minGap).map((c) => c.end)) <= H - pad - 2;
    const units = largest(shape === 'wide' ? 3.8 : 4.2, 2.4, fits);
    const used = cols(units, minGap)[0]!.end - y0 - pad;
    const gap = spread(H - pad - y0 - pad, used, 3, minGap);
    return [
      ...top,
      ...head.els,
      panel(k, 0, y0, cw, H - y0),
      ...cols(units, gap).flatMap((c) => c.els),
    ];
  }
  // Stacked: each horizon's pill and when down the left, its items beside them; Now inside its panel.
  const stack = (units: number, gap: number) => {
    const now = horizon(k, 0, pad, y0 + pad, W - 2 * pad, units, gap, true);
    const next = horizon(k, 1, 0, now.end + pad + gap * 2, W, units, gap, true);
    const later = horizon(k, 2, 0, next.end + gap * 2, W, units, gap, true);
    return { now, els: [...now.els, ...next.els, ...later.els], end: later.end };
  };
  const roomy = H / u >= 140;
  const units = largest(roomy ? 4.2 : 3.9, 2.2, (a) => stack(a, minGap).end <= H - 2);
  // Eight gaps: four between items and the two between horizons (each counts twice).
  const gap = spread(H - y0, stack(units, minGap).end - y0, 8, minGap);
  const s = stack(units, gap);
  return [...top, ...head.els, panel(k, 0, y0, W, s.now.end + pad - y0), ...s.els];
}
