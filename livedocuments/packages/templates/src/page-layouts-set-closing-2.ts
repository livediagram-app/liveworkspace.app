// The Closing infographic layouts built for Work Tracker 1749 (docs/specs/007-editor/pages-mode.md "Closing
// infographics"): the pages a document ends on (the bottom line, what happens next, the one thing to do now, thanks,
// how to reach you, where to go next and the people to ask), each led by one thing. Pure builders on the page kit, the
// tall-page parts (page-layout-tall-kit.ts), the Content set's stacking parts, the Design set's intro and the Time set's
// spreading, laid out in units of the page's short side, so a tall page, a square and a landscape page each get their
// own arrangement; never shared with a slide builder. This file holds the set's shared parts, In Summary and Next Steps;
// -closing-3.ts Call to Action and Thank You, -closing-4.ts Get in Touch, Resources and Team, -closing.ts the catalogue.
import { type Element, type TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { hairline, labelPx, muted, tagPill, type TagTone } from './slide-layout-kit';
import { bold, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block } from './page-layouts-set-content';
import { accentPill, largest } from './page-layouts-set-highlights';
import { spread, wordsFit } from './page-layouts-set-time-2';
import { balancedBlock, balancedWidth, designIntro, endsAlone } from './page-layouts-set-design-2';
import { detailIntro, footLine } from './page-layouts-set-detail-2';

/** A text block, balanced (`balancedBlock`, so its last line keeps two words) only where `bal`: a fitting loop tries a
 *  layout at many sizes plain, and balances the one it keeps. */
export const textAt = (
  k: Kit,
  bal: boolean,
  x: number,
  y: number,
  w: number,
  label: string,
  props: Partial<TextElement>,
) => (bal ? balancedBlock(k, x, y, w, label, props) : block(k, x, y, w, label, props));

/** The left column's width on a square and a landscape page, where the lead part sits beside the rows. */
export const sideWidth = (k: Kit) => k.box.width * (shapeOf(k) === 'wide' ? 0.38 : 0.44);

/** Rows from `y0` to `end`, each `build(units, y, bal)` laying one at a type and returning its elements and where it
 *  ends: set at the largest type up to `max` at which they fit with `min` between them, then spread down the room left
 *  so the page has no band of empty paper at its foot. Returns the elements. */
export function spreadRows(
  count: number,
  y0: number,
  end: number,
  max: number,
  minGap: number,
  build: (i: number, units: number, y: number, bal: boolean) => { els: Element[]; end: number },
) {
  const lay = (units: number, gap: number, bal: boolean) => {
    const els: Element[] = [];
    let y = y0;
    for (let i = 0; i < count; i += 1) {
      const row = build(i, units, y, bal);
      els.push(...row.els);
      y = row.end + (i < count - 1 ? gap : 0);
    }
    return { els, end: y };
  };
  // Every word whole as well: a long one (an address) sets the rows smaller rather than break between its letters.
  const whole = (els: Element[]) => els.every((el) => el.type !== 'text' || wordsFit(el));
  // Tried balanced, as they are placed: a balanced line can wrap once more than a plain one.
  const units = largest(max, max * 0.5, (a) => {
    const at = lay(a, minGap, true);
    return at.end <= end && whole(at.els);
  });
  const used = lay(units, minGap, true).end;
  const gap = spread(end - y0, used - y0, count - 1, minGap);
  return lay(units, gap, true).els;
}

/** A pill at (x, y) as wide as its words at `units` (a label size), in `tone`. */
export function wordPill(
  k: Kit,
  tone: TagTone,
  x: number,
  y: number,
  label: string,
  units: number,
) {
  const px = labelPx(k, units);
  const w = Math.ceil(label.length * px * 0.62 + k.u * 4.5);
  return tagPill(k, tone, x, y, w, k.u * units * 2.1, label, { textSize: px });
}

// ---------- In Summary: the bottom line, set large, and three takeaways.

export const SUMMARY = {
  header: ['Greenfield Schools · Reading review', 'July 2026'] as const,
  pill: 'In summary',
  line: 'Ten minutes of daily reading lifted every class we teach',
  lead: 'A year of daily reading time for 640 pupils in six schools.',
  points: [
    ['01', 'Every class gained', 'Reading ages rose seven months on average'],
    ['02', 'Boys caught up fastest', 'The gap to girls closed from nine months to three'],
    ['03', 'Families kept it going', 'Two in three now read at home most nights'],
  ] as const,
  foot: 'Read the full review and its data at greenfield.sch.uk',
};

/** One takeaway from (x, y) across `w` at `units`: over a hairline its number in display type (quieter) and beside it
 *  the takeaway in bold over a line on it (quieter). Returns them and where they end. */
function takeaway(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  units: number,
  bal: boolean,
  stacked = false,
) {
  const { u } = k;
  const [n, name, note] = SUMMARY.points[i]!;
  // Beside the takeaway on a tall page; over it in a side column, so the takeaway keeps the column's width.
  const nw = u * units * 4;
  const tx = stacked ? x : x + nw + u * 3;
  const num = muted(block(k, x, y + u * 2.5, nw, n, bold(k, units * 2)));
  const ny = stacked ? below(k, num) + u * 0.5 : y + u * 2.5;
  const nm = textAt(k, bal, tx, ny, x + w - tx, name, bold(k, units * 1.15));
  const nt = muted(
    textAt(k, bal, tx, below(k, nm) + u * 0.8, x + w - tx, note, type(k, units * 0.9)),
  );
  return {
    els: [hairline(k, x, y, w), num, nm, nt] as Element[],
    end: Math.max(below(k, num), below(k, nt)),
  };
}

/** Display type from (x, y) across `w`: `label` in bold as large as up to `max` (down to 60% of it) keeps it to `lines`
 *  lines with every word whole, balanced so its last line keeps two words. */
export function displayFit(
  k: Kit,
  x: number,
  y: number,
  w: number,
  label: string,
  max: number,
  lines: number,
) {
  const one = (a: number) => block(k, 0, 0, w, 'X', bold(k, a)).height;
  const fits = (el: TextElement, a: number) => el.height <= one(a) * lines + 2 && wordsFit(el);
  const units = largest(max, max * 0.6, (a) => fits(block(k, x, y, w, label, bold(k, a)), a));
  // The largest size, down to 60% of `max`, whose last line keeps two words in the export's wrap and the editor's,
  // balanced or across `w`; failing that, the size that fits.
  for (let a = units; a >= max * 0.6; a *= 0.97) {
    for (const lw of [balancedWidth(k, w, label, bold(k, a)), w]) {
      const el = block(k, x, y, lw, label, bold(k, a));
      if (fits(el, a) && !endsAlone(el, lw, k)) return el;
    }
  }
  return balancedBlock(k, x, y, w, label, bold(k, units));
}

/** The pill, the bottom line in display type and (where `withLead`) the lead from (0, y) across `w`, the line as large
 *  as up to `max` keeps it to `lines` lines. Returns them and where they end. */
function bottomLine(k: Kit, y: number, w: number, max: number, lines: number, withLead: boolean) {
  const { u } = k;
  const pill = accentPill(k, 0, y, SUMMARY.pill.toUpperCase(), 2.6);
  const line = displayFit(k, 0, y + pill.height + u * 4, w, SUMMARY.line, max, lines);
  const els: Element[] = [pill, line];
  if (!withLead) return { els, bottom: below(k, line) };
  const l = muted(balancedBlock(k, 0, below(k, line) + u * 3, w * 0.9, SUMMARY.lead, type(k, 3.4)));
  return { els: [...els, l], bottom: below(k, l) };
}

/** In Summary: a header line, an accent In Summary pill over the bottom line in display type and a lead, three numbered
 *  takeaways spread down the page and where to read the rest at the foot; a square and a landscape page set the pill,
 *  bottom line and foot down the left and the takeaways down the right. */
export function summaryPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...SUMMARY.header);
  const count = SUMMARY.points.length;
  if (shape === 'tall') {
    const roomy = H / u >= 140;
    const head = bottomLine(k, u * 11, W * 0.92, roomy ? 9 : 8.4, 3, true);
    const foot = footLine(k, 0, W, SUMMARY.foot);
    const rows = spreadRows(
      count,
      head.bottom + u * 8,
      foot.top - u * 4,
      roomy ? 5.4 : 5,
      u * 3,
      (i, a, y, bal) => takeaway(k, i, 0, y, W, a, bal),
    );
    return [...top, ...head.els, ...rows, ...foot.els];
  }
  const lw = sideWidth(k);
  const foot = footLine(k, 0, lw, SUMMARY.foot);
  const head = bottomLine(k, u * 11, lw, shape === 'wide' ? 7.4 : 6.6, 5, shape === 'wide');
  const rx = lw + u * 6;
  const rows = spreadRows(count, u * 11, H, 4, u * 3, (i, a, y, bal) =>
    takeaway(k, i, rx, y, W - rx, a, bal, true),
  );
  return [...top, ...head.els, ...rows, ...foot.els];
}

// ---------- Next Steps: each action, who owns it and by when.

export const NEXT = {
  header: ['Harbour Street Library · Volunteer meeting', 'Agreed 3 June'] as const,
  title: 'Four things before the summer reading club opens',
  lead: 'Who does what, and by when, so the doors open on 19 July.',
  heads: ['By', 'Action and owner'] as const,
  steps: [
    ['14 June', 'Book the visiting author for launch day', 'Priya Shah · events'],
    ['28 June', 'Print 500 reading cards for local schools', 'Tom Reyes · print'],
    ['5 July', 'Train twelve new volunteers on the desk', 'Amara Okafor · volunteers'],
    ['12 July', 'Set up the children’s corner and display', 'Lena Fischer · displays'],
  ] as const,
  foot: 'We meet again on Thursday 26 June, 6pm, in the reading room',
};

/** One step from (x, y) across `w` at `units`, its date column `dw` wide: over a hairline the date in a pill (the
 *  first solid in the accent, the rest outlined) and beside it the action in bold over its owner (quieter). */
function step(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  dw: number,
  units: number,
  bal: boolean,
  stacked = false,
) {
  const { u } = k;
  const [date, action, owner] = NEXT.steps[i]!;
  const ty = y + u * 2.5;
  // The pill a label size that keeps the longest date inside the column.
  const longest = Math.max(...NEXT.steps.map((s) => s[0].length));
  const pu = stacked ? units * 0.72 : Math.min(units * 0.72, (dw - u * 5.5) / (longest * 0.62) / u);
  const pill = wordPill(k, i === 0 ? 'accent' : 'outline', x, ty, date.toUpperCase(), pu);
  // Stacked (a square's narrow column), the date sits over the action, which takes the column's width.
  const ax = stacked ? x : x + dw;
  const ay = stacked ? pill.y - k.box.y + pill.height + u * 1.8 : ty;
  const act = textAt(k, bal, ax, ay, x + w - ax, action, bold(k, units * 1.05));
  const own = muted(
    textAt(k, bal, ax, below(k, act) + u * 0.8, x + w - ax, owner, type(k, units * 0.8)),
  );
  return {
    els: [hairline(k, x, y, w), pill, act, own] as Element[],
    end: Math.max(below(k, own), pill.y - k.box.y + pill.height),
  };
}

/** Next Steps: a header line, the title (what the steps add up to) and a lead, By and Action kickers over four steps
 *  spread down the page, the first date solid in the accent, and when the group meets again at the foot; a landscape
 *  page sets the title, lead and foot down the left and the steps down the right. */
export function nextStepsPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  // A square, like a landscape page, sets the rows down the right: across it they would be too small to read.
  const wide = shape !== 'tall';
  const top = header(k, ...NEXT.header);
  const lw = wide ? sideWidth(k) : W;
  // A square keeps its lead: the left column has the room for it.
  const head =
    shape === 'square'
      ? designIntro(k, lw, NEXT.title, NEXT.lead, 0, 6)
      : detailIntro(k, lw, NEXT.title, NEXT.lead);
  const foot = footLine(k, 0, lw, NEXT.foot);
  const rx = wide ? lw + u * 6 : 0;
  const rw = W - rx;
  const dw = Math.max(u * 22, rw * 0.24);
  const ky = wide ? u * 11 : head.bottom + u * 5;
  const stacked = shape === 'square';
  const kick = stacked
    ? [kicker(k, rx, ky, rw, NEXT.heads[1])]
    : [kicker(k, rx, ky, dw, NEXT.heads[0]), kicker(k, rx + dw, ky, rw - dw, NEXT.heads[1])];
  const end = wide ? H : foot.top - u * 4;
  const max = shape === 'tall' ? (H / u >= 140 ? 4.4 : 4) : 3.6;
  const rows = spreadRows(NEXT.steps.length, ky + u * 6.5, end, max, u * 3, (i, a, y, bal) =>
    step(k, i, rx, y, rw, dw, a, bal, stacked),
  );
  return [...top, ...head.els, ...kick, ...rows, ...foot.els];
}
