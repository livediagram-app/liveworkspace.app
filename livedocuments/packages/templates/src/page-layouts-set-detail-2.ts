// The Detail infographic layouts built for Work Tracker 1748 (docs/specs/007-editor/pages-mode.md "Detail infographics"):
// the pages read up close (plans to choose from, features across plans, two things head to head, a SWOT, a persona, a
// spec sheet and one decision's case for and against), each led by one thing. Pure builders on the page kit, the
// tall-page parts (page-layout-tall-kit.ts), the Content set's stacking parts and the Time set's spreading, laid out in
// units of the page's short side, so a tall page, a square and a landscape page each get their own arrangement; never
// shared with a slide builder. This file holds the set's shared parts, Pricing Plans and Feature Matrix; -detail-3.ts
// and -detail-4.ts the rest, -detail.ts Pros and Cons and the catalogue.
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  accentShape,
  hairline,
  muted,
  ON_ACCENT,
  onAccent,
  onAccentQuiet,
  labelPx,
  tagPill,
  tinted,
} from './slide-layout-kit';
import { bold, header, shapeOf, type } from './page-layout-tall-kit';
import { below, block, footBlock } from './page-layouts-set-content';
import { accentPill, figure, largest } from './page-layouts-set-highlights';
import {
  balancedBlock,
  balancedWidth,
  designIntro,
  designTitle,
} from './page-layouts-set-design-2';
import { featureTable } from './layout-table-kit';

/** A text moved to `y` in the box's terms. */
export const placeAt = <E extends Element>(k: Kit, el: E, y: number): E => ({
  ...el,
  y: Math.round(k.box.y + y),
});

/** The opening every Detail page has under its header line, and where it ends: the title and a quiet lead on a tall
 *  page (`w` wide), the title alone on a square, so the detail under it keeps its size. */
export function detailIntro(k: Kit, w: number, title: string, lead: string) {
  // The Design pages' intro, its title and lead each kept from ending on a word alone, a landscape title at 6 units.
  if (shapeOf(k) === 'square') return designTitle(k, w, title);
  return designIntro(k, w, title, lead, 0, 6);
}

/** A line at the page's foot over a hairline, quieter or in bold: the small print, a verdict. Returns them and where the
 *  hairline sits. */
export function footLine(k: Kit, x: number, w: number, label: string, strong = false) {
  const { u } = k;
  const props = strong ? bold(k, 3.2) : type(k, 2.9);
  // Kept from ending on a word alone, in no more lines (balancedWidth), the hairline still across `w`.
  const foot = footBlock(k, x, balancedWidth(k, w, label, props, true), label, props);
  const top = foot.y - k.box.y - u * 3;
  return { els: [hairline(k, x, top, w), strong ? foot : muted(foot)] as Element[], top };
}

/** A line icon (a tick, a cross) `d` across at (x, y), in the theme's ink or, over the accent, near white. */
export function mark(k: Kit, x: number, y: number, d: number, iconId: string, onSolid = false) {
  return k.shape('icon', x, y, d, d, {
    iconId,
    iconWeight: 'bold',
    ...(onSolid ? { strokeColor: ON_ACCENT } : {}),
  });
}

// ---------- Pricing Plans: plans to choose from, the one most pick leading.

export const PRICING = {
  header: ['Harbour Desk · Memberships', 'Prices a month'] as const,
  title: 'Most members pick Resident',
  lead: 'A desk of your own, the kitchen and the meeting rooms, from £240 a month.',
  plans: [
    [
      'Drop-in',
      '£90',
      'Ten days a month at any free desk',
      ['Kitchen and coffee', 'Fast wifi', 'Two guest passes'],
    ],
    [
      'Resident',
      '£240',
      'Your own desk, open all hours',
      ['Your own desk, 24/7', 'Four hours of rooms', 'A locker and your post'],
    ],
    [
      'Studio',
      '£560',
      'A lockable room for a team of four',
      ['Ten hours of rooms', 'Your name on the door', 'Storage for your kit'],
    ],
  ] as const,
  // The plan most pick: solid in the accent, its badge over its name.
  pick: 1,
  badge: 'Most picked',
  foot: 'harbourdesk.co.uk · no joining fee · leave with a month’s notice',
};

/** A plan's words from (x, y) across `w` at `units`: the name in bold, the price set
 *  large with "a month" under it, who it suits (quieter) and what it includes, each beside a tick. Where `split`, the
 *  includes run down the right half beside the rest. Returns them and where they end. */
function planWords(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  units: number,
  split = false,
) {
  const { u } = k;
  const [name, price, who, includes] = PRICING.plans[i]!;
  const pick = i === PRICING.pick;
  const ink = <E extends Element>(el: E) => (pick ? onAccent(el) : el);
  const quiet = <E extends Element>(el: E) => (pick ? onAccentQuiet(el) : muted(el));
  const lw = split ? w * 0.5 : w;
  const els: Element[] = [];
  const nm = ink(block(k, x, y, lw, name, bold(k, units * 1.15)));
  const pr = ink(figure(k, x, below(k, nm) + u * 0.5, lw, price, units * (split ? 4.2 : 3)));
  // Who it suits, kept from ending on a word alone in no more lines.
  const wh = quiet(
    balancedBlock(k, x, below(k, pr) + u * 0.5, lw - u * 2, who, type(k, units * 0.85)),
  );
  els.push(nm, pr, wh);
  const ix = split ? x + w * 0.52 : x;
  const iw = split ? w * 0.48 : w;
  // Split, the includes start level with who it suits, so that line reads as the price's caption (Describe a Page
  // reads a card's lines under its figure in order: who it suits, then what it includes).
  let iy = split ? wh.y - k.box.y : below(k, wh) + u * 2.5;
  const d = u * units * 0.9;
  includes.forEach((item) => {
    const t = ink(block(k, ix + d + u * 2, iy, iw - d - u * 2, item, type(k, units * 0.9)));
    els.push(mark(k, ix, iy + (u * units * 1.25 - d) / 2, d, 'check', pick), t);
    iy = below(k, t) + u * 1;
  });
  return { els, end: Math.max(iy - u * 1, below(k, wh)) };
}

/** The pick's badge, a tinted tab sitting on its card's top edge at `x`: its middle just above the edge, so the card's
 *  own words stay the plan's (its name over its price, as Describe a Page reads a card). */
function pickTab(k: Kit, x: number, cardY: number) {
  const { u } = k;
  const label = PRICING.badge.toUpperCase();
  const h = u * 2.5 * 2.2;
  const w = Math.ceil(label.length * labelPx(k, 2.5) * 0.62 + u * 6);
  return tagPill(k, 'tint', x, cardY - h / 2 - u * 0.5, w, h, label, { textSize: labelPx(k, 2.5) });
}

/** A plan's card at (x, y), `w` by `h`: solid in the accent for the pick, tinted for the rest, its words inside it at
 *  the largest type up to `max` they fit. */
function planCard(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  h: number,
  max: number,
  split = false,
) {
  const { u } = k;
  const pad = u * 4;
  const shape =
    i === PRICING.pick
      ? accentShape(k, 'square', x, y, w, h, { borderRadius: 'md', strokeWidth: 'none' })
      : tinted(k, 'square', x, y, w, h, { borderRadius: 'md' });
  const at = (a: number) => planWords(k, i, x + pad, y + pad, w - pad * 2, a, split);
  const units = largest(max, max * 0.4, (a) => at(a).end <= y + h - pad);
  return [shape, ...at(units).els, ...(i === PRICING.pick ? [pickTab(k, x + pad, y)] : [])];
}

/** Pricing Plans: a header line, the title (the plan most pick) and a lead, the pick as a wide accent card across the
 *  page, the other plans side by side under it, and the small print at the foot; a landscape page and a square set the
 *  three as columns, the pick in the middle, raised. */
export function pricingPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...PRICING.header);
  const head = detailIntro(k, shape === 'wide' ? W * 0.8 : W, PRICING.title, PRICING.lead);
  const foot = footLine(k, 0, W, PRICING.foot);
  const y0 = head.bottom + u * 6;
  const end = foot.top - u * 4;
  const others = [0, 1, 2].filter((i) => i !== PRICING.pick);
  // A landscape page and a square set the three side by side, the pick raised; a tall page stacks them.
  if (shape !== 'tall') {
    const gap = u * (shape === 'wide' ? 4 : 3);
    const cw = (W - gap * 2) / 3;
    const lift = u * 3;
    const cards = [0, 1, 2].flatMap((i) => {
      const pick = i === PRICING.pick;
      const y = pick ? y0 : y0 + lift;
      return planCard(k, i, i * (cw + gap), y, cw, end - y - (pick ? 0 : lift), 4.2);
    });
    return [...top, ...head.els, ...cards, ...foot.els];
  }
  // The pick across the page, as tall as its words; the others side by side under it to the foot, all at one scale: the
  // largest at which the others' words end inside their cards.
  const pad = u * 4;
  const gap = u * 4;
  const cw = (W - gap) / 2;
  const lay = (a: number) => {
    const words = planWords(k, PRICING.pick, pad, y0 + pad, W - pad * 2, a, true);
    const ph = words.end - y0 + pad;
    const y1 = y0 + ph + u * 4;
    const fits = others.every(
      (i, c) =>
        planWords(k, i, c * (cw + gap) + pad, y1 + pad, cw - pad * 2, a * 0.9).end <= end - pad,
    );
    return { words, ph, y1, fits };
  };
  const units = largest(H / u >= 140 ? 4.4 : 4, 2.2, (a) => lay(a).fits);
  const { words, ph, y1 } = lay(units);
  return [
    ...top,
    ...head.els,
    accentShape(k, 'square', 0, y0, W, ph, { borderRadius: 'md', strokeWidth: 'none' }),
    ...words.els,
    pickTab(k, pad, y0),
    ...others.flatMap((i, c) => planCard(k, i, c * (cw + gap), y1, cw, end - y1, units * 0.9)),
    ...foot.els,
  ];
}

// ---------- Feature Matrix: features across plans, one plan picked.

export const MATRIX = {
  header: ['Pitchside · Plans for clubs', 'Prices from May'] as const,
  title: 'Club does all a Saturday league needs',
  lead: 'Bookings, subs and team sheets in one place, for one price a month.',
  rows: [
    ['', 'Free', 'Club', 'League'],
    ['Online bookings', '✓', '✓', '✓'],
    ['Subs paid by card', '✗', '✓', '✓'],
    ['Team sheets', '✗', '✓', '✓'],
    ['Text reminders', '✗', '✓', '✓'],
    ['League tables', '✗', '✗', '✓'],
    ['Several grounds', '✗', '✗', '✓'],
    ['A month', '£0', '£15', '£45'],
  ] as const,
  // The picked plan's column: washed, its words in bold, an accent pill over it.
  pick: 2,
  pill: 'Our pick',
  foot: 'Prices a month for each club, VAT included. Cancel at any time.',
};

// The share of the table's width its feature names take.
const FEATURE_COL = 0.4;

/** The accent pill over the picked column of a table at (x, y) `w` wide, centred on the column. */
function pickPill(k: Kit, x: number, y: number, w: number) {
  const cols = MATRIX.rows[0].length - 1;
  const cw = (w * (1 - FEATURE_COL)) / cols;
  const cx = x + w * FEATURE_COL + (MATRIX.pick - 0.5) * cw;
  const probe = accentPill(k, 0, 0, MATRIX.pill.toUpperCase(), 2.6);
  return { ...probe, x: Math.round(k.box.x + cx - probe.width / 2), y: Math.round(k.box.y + y) };
}

/** Feature Matrix: a header line, the title (which plan and why) and a lead, an accent pill over the picked column of one
 *  real table of ticks and crosses, the price row last, and the small print at the foot; a landscape page sets the
 *  title, lead and small print down the left and the table down the right. */
export function featureMatrixPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...MATRIX.header);
  const wide = shape === 'wide';
  const lw = wide ? W * 0.34 : W;
  const head = detailIntro(k, lw, MATRIX.title, MATRIX.lead);
  const foot = footLine(k, 0, lw, MATRIX.foot);
  const tx = wide ? lw + u * 6 : 0;
  const tw = W - tx;
  const pillY = wide ? u * 11 : head.bottom + u * 5;
  const pill = pickPill(k, tx, pillY, tw);
  const tableY = pillY + pill.height + u * 1.5;
  const tableEnd = wide ? H : foot.top - u * 4;
  const units = shape === 'tall' ? (H / u >= 140 ? 3.6 : 3.4) : 3.4;
  return [
    ...top,
    ...head.els,
    pill,
    featureTable(k, tx, tableY, tw, tableEnd - tableY, MATRIX.rows, MATRIX.pick, {
      units,
      headUnits: units * 0.8,
      firstCol: FEATURE_COL,
    }),
    ...foot.els,
  ];
}
