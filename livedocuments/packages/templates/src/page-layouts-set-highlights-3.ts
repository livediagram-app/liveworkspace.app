// The last Highlights infographic layouts (Work Tracker 1742): social proof by numbers and names, and one person
// thanked; and the catalogue entries for all seven.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import type { PageLayout } from './page-layouts';
import { hairline, muted } from './slide-layout-kit';
import { bold, facts, header, kicker, roundPhoto, shapeOf, type } from './page-layout-tall-kit';
import { below, block, fitRows } from './page-layouts-set-content';
import {
  accentPill,
  didYouKnowPage,
  figure,
  largest,
  quotePage,
  testimonialsPage,
} from './page-layouts-set-highlights';
import { announcementPage, keyTakeawayPage } from './page-layouts-set-highlights-2';

export type HighlightsSetLayoutId =
  | 'quote'
  | 'did-you-know'
  | 'testimonials'
  | 'key-takeaway'
  | 'announcement'
  | 'trusted-by'
  | 'employee-spotlight';

// ---------- Trusted By: how many use it, how they rate it and who.

export const PROOF = {
  header: ['Ledgerly · Bookkeeping for small firms', '2027'] as const,
  kicker: 'Trusted by',
  count: '12,400',
  what: 'small businesses keep their books on Ledgerly.',
  rating: '4.8 out of 5',
  ratingNote: 'from 3,100 reviews on Trustpilot',
  namesKicker: 'Among them',
  names: [
    'Bramble Bakery',
    'Northside Dental',
    'Fox & Finch Design',
    'Tidewater Yoga',
    'Copper Kettle Café',
    'Marlow Joinery',
  ] as const,
  facts: [
    ['Invoices sent', '2.1 million'],
    ['Hours saved', '6 a month'],
    ['Countries', '14'],
  ] as const,
};

/** The kicker, the count as wide as `w` allows (up to `figUnits`), what they do in bold and the rating: an accent
 *  pill and how many rated it, quieter, beside it. Returns them and where they end. */
function proofStack(k: Kit, x: number, y: number, w: number, figUnits: number, units: number) {
  const { u } = k;
  const kick = kicker(k, x, y, w, PROOF.kicker);
  const count = figure(k, x, y + u * 6, w, PROOF.count, figUnits);
  const what = block(k, x, below(k, count), w, PROOF.what, bold(k, units));
  const py = below(k, what) + u * 4;
  const pill = accentPill(k, x, py, PROOF.rating);
  const nx = x + pill.width + u * 3;
  // Its box as tall as its words, level with the pill's middle while it holds one line.
  const note = muted(block(k, nx, 0, Math.max(u * 10, x + w - nx), PROOF.ratingNote, type(k, 2.7)));
  const ny = py + Math.max(0, (pill.height - note.height) / 2);
  return {
    els: [kick, count, what, pill, { ...note, y: Math.round(k.box.y + ny) }] as Element[],
    bottom: Math.max(py + pill.height, ny + note.height),
  };
}

/** The names as quiet bold wordmarks from `y`, `cols` across, a hairline over each, sharing the room to `end`. */
function nameGrid(
  k: Kit,
  x: number,
  y: number,
  w: number,
  end: number,
  cols: number,
  units: number,
): Element[] {
  const { u } = k;
  const gap = u * 5;
  const cw = (w - gap * (cols - 1)) / cols;
  const rows = Math.ceil(PROOF.names.length / cols);
  const gridTop = y + u * 6.5;
  const rowH = Math.min(u * (k.wide ? 20 : 16), (end - gridTop) / rows);
  return [
    kicker(k, x, y, w, PROOF.namesKicker),
    ...fitRows(k, gridTop, rowH, units, (at) =>
      Array.from({ length: rows }, (_, r) =>
        PROOF.names.slice(r * cols, r * cols + cols).flatMap((name, c) => {
          const cx = x + c * (cw + gap);
          const ry = gridTop + r * rowH;
          return [
            hairline(k, cx, ry, cw),
            muted(block(k, cx, ry + Math.min(u * 3, rowH * 0.22), cw, name, bold(k, at))),
          ];
        }),
      ),
    ),
  ];
}

/** Trusted By: a header line, the count set as wide as the page, what they do, the rating, six customers by name and
 *  three facts. */
export function trustedByPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...PROOF.header);
  if (shape === 'wide') {
    const colW = W * 0.46;
    const rx = W * 0.52;
    const rw = W - rx;
    const factsY = H - u * 10;
    return [
      ...top,
      ...proofStack(k, 0, u * 16, colW, 26, 4.4).els,
      ...nameGrid(k, rx, u * 16, rw, factsY - u * 9, 2, 3.2),
      ...facts(k, rx, factsY, rw, PROOF.facts, 2.9),
    ];
  }
  if (shape === 'square') {
    // The facts give way; the names three across.
    const stack = proofStack(k, 0, u * 12, W, 24, 4.4);
    return [...top, ...stack.els, ...nameGrid(k, 0, stack.bottom + u * 7, W, H, 3, 3.2)];
  }
  const roomy = H / u >= 140;
  const stack = proofStack(k, 0, u * 14, W, 30, roomy ? 5.2 : 4.8);
  const factsY = H - u * 10;
  return [
    ...top,
    ...stack.els,
    ...nameGrid(k, 0, stack.bottom + u * 9, W, factsY - u * 9, 2, roomy ? 3.8 : 3.5),
    ...facts(k, 0, factsY, W, PROOF.facts),
  ];
}

// ---------- Spotlight: one person thanked, and why.

export const SPOT = {
  header: ['Hartley Council · Staff news', 'March 2027'] as const,
  tag: 'Colleague of the month',
  name: 'Joy Adeyemi',
  role: 'Customer services, Town Hall',
  why: '“When the phones went down in the storm, Joy set up a text line in an hour and answered 600 messages herself.”',
  nominated: 'Nominated by 14 colleagues, among them Sam Patel and Ruth Bell.',
  listKicker: 'Three things about Joy',
  things: [
    ['With us', 'Eleven years'],
    ['Ask her about', 'Sea swimming, all year round'],
    ['Her best advice', 'Write it down, then say it out loud'],
  ] as const,
};

/** The three things from `y` to `end`: a kicker, then each a quiet label and its answer in bold, under a hairline. */
function thingRows(k: Kit, x: number, y: number, w: number, end: number, units: number) {
  const { u } = k;
  const rowsTop = y + u * 6.5;
  const rowH = Math.min(u * 13, (end - rowsTop) / SPOT.things.length);
  const labelW = w * 0.36;
  return [
    kicker(k, x, y, w, SPOT.listKicker),
    ...fitRows(k, rowsTop, rowH, units, (at) =>
      SPOT.things.map(([label, value], i) => {
        const ry = rowsTop + i * rowH;
        const pad = Math.min(u * 2.5, rowH * 0.2);
        return [
          hairline(k, x, ry, w),
          muted(block(k, x, ry + pad, labelW - u * 3, label, type(k, at))),
          block(k, x + labelW, ry + pad, w - labelW, value, bold(k, at)),
        ];
      }),
    ),
  ];
}

/** The round photo `d` across and, beside it, the name at the largest type up to `units` on one or two lines and the
 *  role quieter under it, set to the photo's foot. Returns them and where they end. */
function who(k: Kit, x: number, y: number, w: number, d: number, units: number) {
  const { u } = k;
  const tx = x + d + u * 5;
  const tw = x + w - tx;
  // Set to its box's foot, so a line the canvas sets shorter than the estimate leaves no gap over the role.
  const nameAt = (at: number) =>
    block(k, tx, 0, tw, SPOT.name, { ...bold(k, at), textAlignY: 'bottom' });
  const at = largest(units, units * 0.6, (n) => nameAt(n).height <= d * 0.62);
  const n = nameAt(at);
  const r = muted(block(k, tx, 0, tw, SPOT.role, type(k, Math.max(2.8, units * 0.42))));
  const gap = u * 1.5;
  const ny = Math.round(k.box.y + y + d - n.height - gap - r.height);
  return {
    els: [
      roundPhoto(k, x, y, d),
      { ...n, y: ny },
      { ...r, y: Math.round(ny + n.height + gap) },
    ] as Element[],
    bottom: y + d,
  };
}

/** Why: the reason quoted in bold and who nominated them, quieter. */
function why(k: Kit, x: number, y: number, w: number, units: number, withNominated = true) {
  const q = block(k, x, y, w, SPOT.why, bold(k, units));
  if (!withNominated) return { els: [q] as Element[], bottom: below(k, q) };
  const n = muted(block(k, x, below(k, q) + k.u * 2.5, w, SPOT.nominated, type(k, units * 0.68)));
  return { els: [q, n] as Element[], bottom: below(k, n) };
}

/** Spotlight: a header line, an accent pill naming the honour, the photo beside the name, why quoted, who nominated and
 *  three things about them. */
export function spotlightPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...SPOT.header);
  if (shape === 'wide') {
    const colW = W * 0.36;
    const rx = W * 0.43;
    const rw = W - rx;
    const pill = accentPill(k, 0, u * 14, SPOT.tag);
    const photoY = u * 14 + pill.height + u * 6;
    // The name and role at the column's foot, the photo as large as the room above them allows.
    const n = block(k, 0, 0, colW, SPOT.name, bold(k, 6.4));
    const r = muted(block(k, 0, 0, colW, SPOT.role, type(k, 3)));
    const ry = H - r.height;
    const ny = ry - u - n.height;
    const d = Math.min(colW, ny - u * 5 - photoY);
    const why1 = why(k, rx, u * 14, rw, 4.2);
    return [
      ...top,
      pill,
      roundPhoto(k, 0, photoY, d),
      { ...n, y: Math.round(k.box.y + ny) },
      { ...r, y: Math.round(k.box.y + ry) },
      ...why1.els,
      ...thingRows(k, rx, Math.max(why1.bottom + u * 9, H * 0.52), rw, H, 3.2),
    ];
  }
  const square = shape === 'square';
  const roomy = H / u >= 140;
  const pill = accentPill(k, 0, u * (square ? 12 : 14), SPOT.tag);
  const d = u * (square ? 20 : roomy ? 36 : 32);
  const person = who(k, 0, pill.y - k.box.y + pill.height + u * 6, W, d, square ? 7.5 : 9);
  // A square drops who nominated them, so the three things keep their room.
  const reason = why(
    k,
    0,
    person.bottom + u * (square ? 5 : 7),
    W,
    square ? 3.6 : roomy ? 5 : 4.6,
    !square,
  );
  const rowsY = Math.max(reason.bottom + u * (square ? 6 : 8), H - u * (square ? 30 : 42));
  return [
    ...top,
    pill,
    ...person.els,
    ...reason.els,
    ...thingRows(k, 0, rowsY, W, H, square ? 3 : roomy ? 3.6 : 3.4),
  ];
}

// The Highlights infographic layouts. Quote, Did You Know?, Testimonials, Announcement and Spotlight keep their ids,
// rebuilt here; each says what it is, when to reach for it, when not to and what to fill in.
export const HIGHLIGHTS_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'quote',
    category: 'highlights',
    label: 'Quote',
    description: 'One person’s words set huge, who said them and why they matter',
    whenToUse:
      "One person's words. Not reviews (Testimonials). Fill the quote, lead, name, role, 3 facts.",
    build: (b: LayoutBox) => quotePage(kit(b)),
  },
  {
    id: 'did-you-know',
    category: 'highlights',
    label: 'Did You Know?',
    description: 'One surprising figure set huge, what it means and three to compare it with',
    whenToUse:
      'One surprising figure. Not several (Data). Fill figure, what it means, lead, 3 rows, source.',
    build: (b: LayoutBox) => didYouKnowPage(kit(b)),
  },
  {
    id: 'testimonials',
    category: 'highlights',
    label: 'Testimonials',
    description: 'The strongest review on a panel, two more and the rating',
    whenToUse:
      "Customers' words. Not one person (Quote). Fill title, lead, 3 quotes with names, 3 facts.",
    build: (b: LayoutBox) => testimonialsPage(kit(b)),
  },
  {
    id: 'key-takeaway',
    category: 'highlights',
    label: 'Key Takeaway',
    description: 'The one thing to remember set huge, so what, and three figures as evidence',
    whenToUse:
      'A finding to remember. Not a list (Content). Fill statement, so what, 3 figures, source.',
    build: (b: LayoutBox) => keyTakeawayPage(kit(b)),
  },
  {
    id: 'announcement',
    category: 'highlights',
    label: 'Announcement',
    description: 'The news set huge, what is new on a panel, and when, where and cost',
    whenToUse:
      'News: an opening or launch. Not an event invite (Event). Fill news, lead, 3 things, 3 facts.',
    build: (b: LayoutBox) => announcementPage(kit(b)),
  },
  {
    id: 'trusted-by',
    category: 'highlights',
    label: 'Trusted By',
    description: 'How many use it set huge, the rating and six customers by name',
    whenToUse:
      'Proof by numbers and names. Not their words (Testimonials). Fill count, what, rating, 6 names.',
    build: (b: LayoutBox) => trustedByPage(kit(b)),
  },
  {
    id: 'employee-spotlight',
    category: 'highlights',
    label: 'Spotlight',
    description: 'One person thanked: photo and name, why, and three things about them',
    whenToUse:
      'Thanking one person. Not a team (Team). Fill honour, name, role, why, nominated, 3 things.',
    build: (b: LayoutBox) => spotlightPage(kit(b)),
  },
];
