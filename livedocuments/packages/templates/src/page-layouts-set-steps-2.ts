// More Steps infographic layouts (Work Tracker 1745): a list to tick off, a loop that repeats and where people drop
// out. The shared parts are in page-layouts-set-steps.ts.
import { textWordsWidth, type Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { hairline, muted, outlined, tinted } from './slide-layout-kit';
import { bold, facts, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block, fitRows, intro, stackedFacts } from './page-layouts-set-content';
import { accentPill, figure } from './page-layouts-set-highlights';
import { opening, settle, stepDisc } from './page-layouts-set-steps';

// A line's height as a share of its type (the canvas's).
const LINE = 1.25;

// ---------- Checklist: things to tick off, grouped by when.

export const CHECKLIST = {
  header: ['Keyfield Removals · Moving guide', 'Print and tick'] as const,
  title: 'Moving day, sorted',
  lead: 'Nine things people wish they had done sooner.',
  groups: [
    [
      'Two weeks before',
      [
        ['Book the van', 'Fridays go first.'],
        ['Tell your bank', 'One form does it.'],
        ['Redirect your post', 'Allow five days.'],
      ],
    ],
    [
      'The day before',
      [
        ['Empty the freezer', 'A towel on the floor.'],
        ['Pack a first box', 'Kettle and mugs.'],
        ['Charge your phone', 'For keys and maps.'],
      ],
    ],
    [
      'On the day',
      [
        ['Read the meters', 'Take a photo.'],
        ['Check cupboards', 'Loft and shed too.'],
        ['Hand over the keys', 'Ask for a receipt.'],
      ],
    ],
  ] as const,
  // The item most often forgotten: its group and place in it, and the pill that marks it.
  forgotten: [2, 0] as const,
  forgottenTag: 'Most forgotten',
  facts: [
    ['Moving day helpline', '0800 123 456'],
    ['Boxes', 'Free to borrow'],
    ['Book online', 'keyfield.co.uk'],
  ] as const,
};

/** One group from `y`: a kicker naming when, then its items `rowH` apart, each under a hairline: an empty box to tick,
 *  the item in bold and its quiet line, beside it (a page's full width) or under it (a column); the most forgotten item
 *  marked by an accent pill at its row's end. Returns each row with where its words must end, at type `s`. */
function checkGroup(
  k: Kit,
  g: number,
  x: number,
  y: number,
  w: number,
  rowH: number,
  s: number,
  beside: boolean,
  extra = 0,
): (readonly [Element[], number])[] {
  const { u } = k;
  const [when, items] = CHECKLIST.groups[g]!;
  const box = u * s * 1.15;
  const tx = x + box + u * 3.5;
  const rowsTop = y + u * 6.5;
  const lineH = u * s * LINE;
  // Beside: the items take what the widest needs on one line (up to half the room after the box), their lines the rest.
  const widest = Math.max(
    ...CHECKLIST.groups.flatMap(([, rows]) =>
      rows.map(([item]) => textWordsWidth(k.text(0, 0, w, 10, item, bold(k, s)))),
    ),
  );
  const itemW = beside ? Math.min((x + w - tx) * 0.5, widest * 1.1 + u * 2) : x + w - tx;
  return [
    [[kicker(k, x, y, w, when)], rowsTop],
    ...items.map(([item, line], i) => {
      // The row at the most forgotten's place, in every group so the rows stay level, `extra` taller for its pill.
      const ry = rowsTop + i * rowH + (i > CHECKLIST.forgotten[1] ? extra : 0);
      const pad = Math.min(u * 2.5, rowH * 0.18);
      const marked = CHECKLIST.forgotten[0] === g && CHECKLIST.forgotten[1] === i;
      const pill = marked ? accentPill(k, 0, 0, CHECKLIST.forgottenTag, 2.4) : undefined;
      const pillW = pill ? pill.width + u * 3 : 0;
      const t = block(k, tx, ry + pad, itemW, item, bold(k, s));
      const lx = beside ? tx + itemW + u * 3 : tx;
      const ln = muted(block(k, lx, 0, x + w - lx - (beside ? pillW : 0), line, type(k, s * 0.85)));
      const ly = beside ? ry + pad + (lineH - u * s * 0.85 * LINE) / 2 : below(k, t) + u * 0.5;
      // In a column the pill sits under the item's line, and the row keeps room for it.
      const pillY = beside
        ? ry + pad + (lineH - (pill?.height ?? 0)) / 2
        : ly + ln.height + u * 0.6;
      const els: Element[] = [
        hairline(k, x, ry, w),
        outlined(k, 'square', x, ry + pad + (lineH - box) / 2, box, box, {
          borderRadius: 'sm',
          strokeWidth: 'medium',
        }),
        t,
        { ...ln, y: Math.round(k.box.y + ly) },
      ];
      if (pill) {
        els.push({
          ...pill,
          x: Math.round(k.box.x + (beside ? x + w - pill.width : x)),
          y: Math.round(k.box.y + pillY),
        });
      }
      const rowEnd = ry + rowH + (i === CHECKLIST.forgotten[1] ? extra : 0);
      return [els, rowEnd - (pill && !beside ? pill.height + u * 2.4 : 0)] as const;
    }),
  ];
}

/** Checklist: a header line, the title and a lead, three groups of items to tick, the most forgotten marked in the
 *  accent, and three facts. */
export function checklistPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...CHECKLIST.header);
  const groups = CHECKLIST.groups.length;
  const perGroup = CHECKLIST.groups[0][1].length;
  if (shape !== 'tall') {
    // The title and lead across the top, their boxes two lines at least, and the three groups side by side, each
    // item's line under it; the facts give way, so each row keeps room for the most forgotten's pill under its line.
    const head = intro(k, 0, u * 11, W, CHECKLIST.title, 6, CHECKLIST.lead, 3, W * 0.88, 2);
    const gap = u * 5;
    const cw = (W - gap * (groups - 1)) / groups;
    const y = head.bottom + u * 6;
    // The most forgotten's row (and its fellows in the other groups) that much taller, room for its pill.
    const extra = accentPill(k, 0, 0, CHECKLIST.forgottenTag, 2.4).height + u * 2.4;
    const rowH = (H - y - u * 6.5 - extra) / perGroup;
    return [
      ...top,
      ...head.els,
      ...settle(k, shape === 'square' ? 3.4 : 3.2, (s) =>
        CHECKLIST.groups.flatMap((_, g) =>
          checkGroup(k, g, g * (cw + gap), y, cw, rowH, s, false, extra),
        ),
      ),
    ];
  }
  // The groups one under another down the page, each line beside its item.
  const head = opening(k, CHECKLIST.title, CHECKLIST.lead);
  const y = head.bottom + u * 7;
  const end = H - u * 16;
  const groupGap = u * 4;
  const kickH = u * 6.5;
  const rowH = (end - y - groups * kickH - (groups - 1) * groupGap) / (groups * perGroup);
  const groupH = kickH + perGroup * rowH + groupGap;
  const roomy = H / u >= 140;
  return [
    ...top,
    ...head.els,
    ...settle(k, roomy ? 3.4 : 3.2, (s) =>
      CHECKLIST.groups.flatMap((_, g) => checkGroup(k, g, 0, y + g * groupH, W, rowH, s, true)),
    ),
    ...facts(k, 0, H - u * 10, W, CHECKLIST.facts),
  ];
}

// ---------- Cycle: a loop that repeats, the end feeding the start.

export const CYCLE = {
  header: ['Brightpath Software · How we work', 'Team handbook'] as const,
  title: 'Our sprint loop',
  lead: 'The rhythm every product team at Brightpath keeps, from planning to looking back.',
  turn: '2 weeks',
  turnNote: 'then round again',
  stages: [
    ['Plan', 'Day 1', 'Take work from the top.'],
    ['Build', 'Days 2 to 8', 'Ship small changes daily.'],
    ['Review', 'Day 9', 'Show the people who asked.'],
    ['Look back', 'Day 10', 'Agree one change, go again.'],
  ] as const,
  facts: [
    ['Teams', 'Six'],
    ['Stand-up', '9.30 daily'],
    ['Demo', 'Day 9'],
  ] as const,
};

// The room a ring takes over its own width: its discs stand half out of it.
const RING_ROOM = 1.15;

/** The ring `D` across centred on (cx, cy): a hairline circle, four numbered discs on it clockwise from the top (the
 *  first, where the loop starts, in the accent), and the turn's length in bold over a quiet note in its middle. */
function ring(k: Kit, cx: number, cy: number, D: number): Element[] {
  const { u } = k;
  const d = D * 0.15;
  const r = D / 2;
  const spots = [
    [cx, cy - r],
    [cx + r, cy],
    [cx, cy + r],
    [cx - r, cy],
  ] as const;
  // The turn's length as wide as the ring's middle allows, so a longer one (12 months) keeps its size.
  const iw = D * 0.74;
  const fig = figure(k, cx - iw / 2, 0, iw, CYCLE.turn, D / u / 7);
  const note = muted(
    block(k, cx - iw / 2, 0, iw, CYCLE.turnNote, type(k, Math.max(2.6, D / u / 24))),
  );
  const fy = cy - (fig.height + note.height) / 2;
  return [
    outlined(k, 'circle', cx - r, cy - r, D, D, { strokeWidth: 'medium' }),
    ...spots.map(([sx, sy], i) => stepDisc(k, sx - d / 2, sy - d / 2, d, String(i + 1), i === 0)),
    { ...fig, y: Math.round(k.box.y + fy), textAlignX: 'center' },
    { ...note, y: Math.round(k.box.y + fy + fig.height), textAlignX: 'center' },
  ];
}

/** One stage of the key at (x, y): its number and name in bold, when quieter in bold, and a quiet line, under a
 *  hairline. */
function stage(k: Kit, i: number, x: number, y: number, w: number, s: number): Element[] {
  const { u } = k;
  const [name, when, line] = CYCLE.stages[i]!;
  const t = block(k, x, y + u * 2.5, w, `${i + 1}  ${name}`, bold(k, s));
  const wh = muted(block(k, x, below(k, t), w, when, bold(k, s * 0.8)));
  return [
    hairline(k, x, y, w),
    t,
    wh,
    muted(block(k, x, below(k, wh) + u * 0.5, w, line, type(k, s * 0.8))),
  ];
}

/** Cycle: a header line, the title and a lead, the ring with four numbered stages and the turn's length in its middle,
 *  a key of the stages and three facts. */
export function cyclePage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...CYCLE.header);
  const n = CYCLE.stages.length;
  if (shape === 'wide') {
    // The title, lead and ring down the left; the key and the facts down the right.
    const colW = W * 0.46;
    const rx = W * 0.54;
    const rw = W - rx;
    const head = opening(k, CYCLE.title, CYCLE.lead, colW);
    // The discs stand half out of the ring, so it keeps that much room on every side.
    const room = Math.min(colW, H - head.bottom - u * 6);
    const factsY = H - u * 10;
    const keyTop = u * 12;
    const rowH = (factsY - u * 9 - keyTop) / n;
    return [
      ...top,
      ...head.els,
      ...ring(k, room / 2, H - room / 2, room / RING_ROOM),
      ...fitRows(k, keyTop, rowH, 3.6, (s) =>
        CYCLE.stages.map((_, i) => stage(k, i, rx, keyTop + i * rowH, rw, s)),
      ),
      ...facts(k, rx, factsY, rw, CYCLE.facts, 3),
    ];
  }
  if (shape === 'square') {
    // The title and lead across the top, the ring on the left and the key down the right; the facts give way.
    const head = opening(k, CYCLE.title, CYCLE.lead);
    const y = head.bottom + u * 7;
    const rx = W * 0.54;
    const room = Math.min(W * 0.5, H - y);
    const rowH = (H - y) / n;
    return [
      ...top,
      ...head.els,
      ...ring(k, room / 2, y + (H - y) / 2, room / RING_ROOM),
      ...fitRows(k, y, rowH, 3.8, (s) =>
        CYCLE.stages.map((_, i) => stage(k, i, rx, y + i * rowH, W - rx, s)),
      ),
    ];
  }
  const roomy = H / u >= 140;
  const head = opening(k, CYCLE.title, CYCLE.lead);
  const factsY = H - u * 10;
  // The key two by two over the facts; the ring as large as the room above it allows.
  const keyRowH = u * (roomy ? 15 : 14);
  const keyTop = factsY - u * 9 - keyRowH * 2;
  const room = Math.min(W * 0.8, keyTop - u * 5 - head.bottom - u * 5);
  const gap = u * 6;
  const cw = (W - gap) / 2;
  return [
    ...top,
    ...head.els,
    ...ring(k, W / 2, head.bottom + u * 5 + room / 2, room / RING_ROOM),
    ...fitRows(k, keyTop, keyRowH, roomy ? 3.4 : 3.2, (s) =>
      [0, 1].map((r) =>
        [0, 1].flatMap((c) => stage(k, r * 2 + c, c * (cw + gap), keyTop + r * keyRowH, cw, s)),
      ),
    ),
    ...facts(k, 0, factsY, W, CYCLE.facts),
  ];
}

// ---------- Funnel: how many stay at each stage, and where they leave.

export const FUNNEL = {
  header: ['Fernleaf Plants · Online shop', 'July to September 2027'] as const,
  title: 'Where our shoppers go',
  lead: 'Of every hundred people who visit, six buy a plant. Most leave before the basket.',
  stages: [
    ['Visited the shop', '48,000'],
    ['Added to basket', '12,000'],
    ['Started checkout', '3,600'],
    ['Paid', '2,700'],
  ] as const,
  goOn: ['25% go on', '30% go on', '75% go on'] as const,
  // Which gap is the biggest drop, and the pill that names it.
  drop: 0,
  dropTag: 'Biggest drop',
  facts: [
    ['Buy in the end', '5.6%'],
    ['Average order', '£34'],
    ['Back within a year', '41%'],
  ] as const,
};

// Each band this share of the widest narrower than the one above it: a fixed taper, showing order, not scale.
const FUNNEL_TAPER = 0.14;

/** The bands centred in (x, w) from `y` to `end`: each tinted, narrower than the last, its stage's name and count in
 *  bold; between them the share that goes on, quieter, and an accent pill at the biggest drop. */
function bands(k: Kit, x: number, y: number, w: number, end: number, units: number): Element[] {
  const { u } = k;
  const n = FUNNEL.stages.length;
  // Each gap at least the drop's pill and a clear margin above and below it, so the pill never meets a band.
  const minGap = u * 2.4 * 2.2 + u * 4;
  const bandH = Math.min(u * 20, (end - y) / (n + (n - 1) * 0.6), (end - y - (n - 1) * minGap) / n);
  const gapH = (end - y - n * bandH) / (n - 1);
  const pad = u * 4;
  const shapes: Element[] = [];
  const els = fitRows(k, y, bandH + gapH, units, (s) =>
    FUNNEL.stages.map(([name, count], i) => {
      const bw = w * (1 - FUNNEL_TAPER * i);
      const bx = x + (w - bw) / 2;
      const by = y + i * (bandH + gapH);
      // The name on the left of the band, the count on its right, side by side.
      const c = block(k, bx + bw * 0.62, 0, bw * 0.38 - pad, count, {
        ...bold(k, s * 1.25),
        textAlignX: 'right',
      });
      const nm = block(k, bx + pad, 0, bw * 0.6 - pad, name, bold(k, s));
      const row: Element[] = [
        { ...nm, y: Math.round(k.box.y + by + (bandH - nm.height) / 2) },
        { ...c, y: Math.round(k.box.y + by + (bandH - c.height) / 2) },
      ];
      if (i < n - 1) {
        const gy = by + bandH;
        const label = muted(
          block(k, x, 0, w, FUNNEL.goOn[i]!, { ...bold(k, s * 0.8), textAlignX: 'center' }),
        );
        if (i === FUNNEL.drop) {
          // The share on the left of the middle, the pill on its right, both level with the gap's middle.
          const pill = accentPill(k, 0, 0, FUNNEL.dropTag, 2.4);
          const lw = w / 2 - u * 2;
          const left = {
            ...label,
            x: Math.round(k.box.x + x),
            width: Math.round(lw),
            textAlignX: 'right' as const,
          };
          row.push(
            { ...left, y: Math.round(k.box.y + gy + (gapH - left.height) / 2) },
            {
              ...pill,
              x: Math.round(k.box.x + x + w / 2 + u * 2),
              y: Math.round(k.box.y + gy + (gapH - pill.height) / 2),
            },
          );
        } else {
          row.push({ ...label, y: Math.round(k.box.y + gy + (gapH - label.height) / 2) });
        }
      }
      return row;
    }),
  );
  FUNNEL.stages.forEach((_, i) => {
    const bw = w * (1 - FUNNEL_TAPER * i);
    shapes.push(
      tinted(k, 'square', x + (w - bw) / 2, y + i * (bandH + gapH), bw, bandH, {
        borderRadius: 'md',
      }),
    );
  });
  return [...shapes, ...els];
}

/** Funnel: a header line, the title and a lead, four bands narrowing down the page with the share that goes on
 *  between them, the biggest drop marked in the accent, and three facts. */
export function funnelPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...FUNNEL.header);
  if (shape === 'wide') {
    const colW = W * 0.34;
    const rx = W * 0.4;
    const head = opening(k, FUNNEL.title, FUNNEL.lead, colW);
    return [
      ...top,
      ...head.els,
      ...stackedFacts(k, 0, head.bottom + u * 8, colW, FUNNEL.facts, H),
      ...bands(k, rx, u * 12, W - rx, H, 3.6),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  const head = opening(k, FUNNEL.title, FUNNEL.lead);
  return [
    ...top,
    ...head.els,
    // A square's facts give way, so its bands keep their height and the drop's pill its gap.
    ...bands(
      k,
      0,
      head.bottom + u * 8,
      W,
      H - u * (square ? 0 : 16),
      square ? 3.3 : roomy ? 3.6 : 3.4,
    ),
    ...(square ? [] : facts(k, 0, H - u * 10, W, FUNNEL.facts)),
  ];
}
