// The Detail infographic layouts, part three (Work Tracker 1748; docs/specs/007-editor/pages-mode.md "Detail
// infographics"): Persona, the one person a product is for, and Spec Sheet, one thing read up close.
import type { Element, TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { hairline, muted, quoteMarkDisc } from './slide-layout-kit';
import { bold, header, kicker, roundPhoto, shapeOf, type } from './page-layout-tall-kit';
import { below, block } from './page-layouts-set-content';
import { accentPill, figure, largest } from './page-layouts-set-highlights';
import { spread } from './page-layouts-set-time-2';
import { detailIntro, placeAt } from './page-layouts-set-detail-2';
import { balancedBlock } from './page-layouts-set-design-2';

// ---------- Persona: the one person a product is for.

export const PERSONA = {
  header: ['Pitchside · Who we build for', 'Persona 1 of 3'] as const,
  name: 'Jo Marsh',
  role: 'Secretary, Calder Town FC under-12s',
  quote: 'I spend Friday nights chasing who is playing on Saturday.',
  lists: [
    ['Goals', ['Know the team by Thursday', 'Subs paid without asking', 'Hand the job on one day']],
    [
      'Frustrations',
      [
        'Replies spread over three group chats',
        'Cash handed over in envelopes',
        'A spreadsheet only she understands',
      ],
    ],
  ] as const,
  // Their numbers: one stat row an author edits, each a figure over what it counts.
  stats: [
    ['44', 'years old'],
    ['5 hrs', 'of admin a week'],
    ['16', 'players to pick from'],
  ] as const,
};

/** Their numbers from (x, y), `w` by `h`: a hairline over one stat row, borderless, in the theme's ink. */
function personaStats(k: Kit, x: number, y: number, w: number, h: number): Element[] {
  return [
    hairline(k, x, y, w),
    k.shape('stat-row', x, y + k.u * 2, w, h - k.u * 2, {
      label: '',
      fillColor: 'transparent',
      strokeWidth: 'none',
      stats: PERSONA.stats.map(([value, caption]) => ({ value, caption })),
    }),
  ];
}

/** The two lists side by side from (x, y) across `w`, `gap` between items: each a kicker, then its items in bold over
 *  hairlines. Returns them and where they end. */
function personaLists(k: Kit, x: number, y: number, w: number, units: number, gap: number) {
  const { u } = k;
  const colGap = u * (w < u * 70 ? 3 : 5);
  const cw = (w - colGap) / 2;
  const els: Element[] = [];
  let end = y;
  PERSONA.lists.forEach(([name, items], c) => {
    const cx = x + c * (cw + colGap);
    els.push(kicker(k, cx, y, cw, name));
    let iy = y + u * 6.5;
    items.forEach((item, i) => {
      const t = block(k, cx, iy + u * 1.8, cw, item, bold(k, units));
      els.push(hairline(k, cx, iy, cw), t);
      iy = below(k, t) + (i < items.length - 1 ? gap : 0);
    });
    end = Math.max(end, iy);
  });
  return { els, end };
}

/** Their words beside the accent quote disc, from (x, y) across `w`. Returns them and where they end. */
function personaQuote(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const d = u * units * 2;
  const q = block(k, x + d + u * 4, y, w - d - u * 4, PERSONA.quote, bold(k, units));
  return {
    els: [...quoteMarkDisc(k, x, y + u * 0.5, d), q] as Element[],
    end: Math.max(below(k, q), y + d),
  };
}

/** The portrait beside the name in display type and the role, from (x, y) across `w`, the portrait `d` across. */
function personaWho(k: Kit, x: number, y: number, w: number, d: number, units: number) {
  const { u } = k;
  const tx = x + d + u * 5;
  const nm = block(k, tx, 0, w - (tx - x), PERSONA.name, bold(k, units));
  const role = muted(balancedBlock(k, tx, 0, w - (tx - x), PERSONA.role, type(k, units * 0.42)));
  const top = y + Math.max(0, (d - nm.height - role.height) / 2);
  return {
    els: [
      roundPhoto(k, x, y, d),
      placeAt(k, nm, top),
      placeAt(k, role, top + nm.height),
    ] as Element[],
    end: Math.max(y + d, top + nm.height + role.height),
  };
}

/** Persona: a header line, the portrait beside the name and role, their words set large behind an accent quote disc,
 *  Goals and Frustrations side by side, and their numbers in a stat row at the foot; a square and a landscape page set the
 *  portrait, name and role down the left and their words, the lists and the numbers down the right. */
export function personaPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...PERSONA.header);
  const minGap = u * 2;
  if (shape !== 'tall') {
    // A square sets their words and lists beside the portrait too, so the lists keep their size.
    const lw = W * (shape === 'square' ? 0.34 : 0.32);
    const d = lw * 0.62;
    const name = block(k, 0, u * 11 + d + u * 5, lw, PERSONA.name, bold(k, 7.4));
    const role = muted(balancedBlock(k, 0, below(k, name), lw, PERSONA.role, type(k, 3.1)));
    const rx = lw + u * 7;
    const rw = W - rx;
    // Their numbers across the foot, under the lists, so each keeps its words whole.
    const statsH = u * 15;
    const listEnd = H - statsH - u * 4;
    const fit = (a: number) => {
      const q = personaQuote(k, rx, u * 11, rw, a * 1.6);
      return { q, l: personaLists(k, rx, q.end + u * 7, rw, a, minGap) };
    };
    const units = largest(3.8, 2.2, (a) => fit(a).l.end <= listEnd);
    const { q, l } = fit(units);
    // Their numbers run the page's full width where the portrait, name and role end above them, so each caption keeps
    // its words whole; otherwise under the right side.
    const across = below(k, role) + u * 4 <= H - statsH;
    const lists = personaLists(
      k,
      rx,
      q.end + u * 7,
      rw,
      units,
      spread(listEnd - q.end - u * 7, l.end - q.end - u * 7, 4, minGap),
    );
    return [
      ...top,
      roundPhoto(k, 0, u * 11, d),
      name,
      role,
      ...q.els,
      ...lists.els,
      ...(across
        ? personaStats(k, 0, H - statsH, W, statsH)
        : personaStats(k, rx, H - statsH, rw, statsH)),
    ];
  }
  const roomy = H / u >= 140;
  const statsH = u * 18;
  const end = H - statsH - u * 5;
  const who = personaWho(k, 0, u * 11, W, u * 26, 8.4);
  const qy = who.end + u * 6;
  const fit = (a: number) => {
    const q = personaQuote(k, 0, qy, W, a * 1.7);
    return { q, l: personaLists(k, 0, q.end + u * 7, W, a, minGap) };
  };
  const units = largest(roomy ? 4.8 : 4.4, 2.4, (a) => fit(a).l.end <= end);
  const { q, l } = fit(units);
  const ly = q.end + u * 7;
  const lists = personaLists(k, 0, ly, W, units, spread(end - ly, l.end - ly, 4, minGap));
  return [...top, ...who.els, ...q.els, ...lists.els, ...personaStats(k, 0, H - statsH, W, statsH)];
}

// ---------- Spec Sheet: one thing read up close.

// The least height, in units, the picture keeps on a tall page.
const PICTURE_MIN = 14;

export const SPEC = {
  header: ['Calder Cycles · Commuter e-bike', 'Model year 2027'] as const,
  title: 'The Calder Commuter',
  lead: 'An electric bike for hills, rain and the everyday ride to work.',
  pill: 'Range',
  figure: '80 km',
  what: 'on one charge, in eco mode',
  specs: [
    ['Weight', '19 kg with battery'],
    ['Motor', '250 W rear hub'],
    ['Battery', '500 Wh, removable'],
    ['Charge time', '4.5 hours'],
    ['Gears', '8-speed hub'],
    ['Brakes', 'Hydraulic discs'],
    ['Frame sizes', 'S, M and L'],
    ['Price', '£1,899'],
  ] as const,
};

/** The headline figure from (x, y) across `w`: the accent pill naming it, the figure set large and what it measures
 *  (quieter) beside it, or under it where `under`. Returns them and where they end. */
function specFigure(k: Kit, x: number, y: number, w: number, units: number, under = false) {
  const { u } = k;
  const pill = accentPill(k, x, y, SPEC.pill.toUpperCase(), 2.6);
  const fy = y + pill.height + u * 2;
  const fw = under ? w : w * 0.55;
  const fig = figure(k, x, fy, fw, SPEC.figure, units);
  const wx = under ? x : x + Math.min(fw, fig.width) + u * 4;
  const what = muted(balancedBlock(k, wx, 0, x + w - wx, SPEC.what, type(k, 3.3)));
  const wy = under ? below(k, fig) : below(k, fig) - what.height - u * 1.5;
  return {
    els: [pill, fig, placeAt(k, what, wy)] as TextElement[],
    end: Math.max(below(k, fig), wy + what.height),
  };
}

/** The specifications from `y` in `cols` columns across `w`, `gap` between rows: each over a hairline, its label in
 *  quiet capitals over its value in bold. Returns them and where they end. */
function specGrid(
  k: Kit,
  x: number,
  y: number,
  w: number,
  cols: number,
  units: number,
  gap: number,
) {
  const { u } = k;
  const colGap = u * 5;
  const cw = (w - colGap * (cols - 1)) / cols;
  const perCol = Math.ceil(SPEC.specs.length / cols);
  const lineH = block(k, x, y, cw, 'X', bold(k, units)).height;
  const els: Element[] = [];
  let oneLine = true;
  let ry = y;
  // Row by row, so the two columns' rules line up: each row as tall as its taller value.
  for (let r = 0; r < perCol; r += 1) {
    let rowEnd = ry;
    for (let c = 0; c < cols; c += 1) {
      const spec = SPEC.specs[c * perCol + r];
      if (!spec) continue;
      const [label, value] = spec;
      const cx = x + c * (cw + colGap);
      const lb = kicker(k, cx, ry + u * 1.5, cw, label);
      const v = block(k, cx, ry + u * 6.5, cw, value, bold(k, units));
      if (v.height > lineH + 1) oneLine = false;
      els.push(hairline(k, cx, ry, cw), lb, v);
      rowEnd = Math.max(rowEnd, below(k, v));
    }
    ry = rowEnd + (r < perCol - 1 ? gap : 0);
  }
  return { els, end: ry, oneLine };
}

/** Spec Sheet: a header line, the name as the title and a lead, a picture of the thing, eight specifications in two
 *  columns, and at the foot the headline figure set large beside what it measures under an accent pill; a square sets
 *  the picture and figure down the left and the specs down the right, a landscape page the title, lead and figure down
 *  the left and the picture and specs down the right. */
/** The specs as one list from (x, y) across `w` (a square), `gap` between rows: each over a hairline, its name as a
 *  kicker at the left and its value in bold beside it, so every row lines up. Returns them, where they end and whether
 *  each value kept to one line. */
function specList(k: Kit, x: number, y: number, w: number, units: number, gap: number) {
  const { u } = k;
  const lw = w * 0.38;
  const vx = x + lw + u * 2;
  const vw = x + w - vx;
  const lineH = block(k, vx, y, vw, 'X', bold(k, units)).height;
  const els: Element[] = [];
  let oneLine = true;
  let ry = y;
  SPEC.specs.forEach(([label, value], i) => {
    const v = block(k, vx, ry + u * 1.6, vw, value, bold(k, units));
    if (v.height > lineH + 1) oneLine = false;
    const lb = kicker(k, x, 0, lw, label) as TextElement;
    els.push(hairline(k, x, ry, w), placeAt(k, lb, ry + u * 1.6 + (lineH - lb.height) / 2), v);
    ry = below(k, v) + (i < SPEC.specs.length - 1 ? gap : 0);
  });
  return { els, end: ry, oneLine };
}

export function specSheetPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...SPEC.header);
  const minGap = u * 1.5;
  const fill = (x: number, y: number, w: number, cols: number, max: number) => {
    // As large as fits, each value kept to one line where any size can.
    const fits = (a: number, whole: boolean) => {
      const g = specGrid(k, x, y, w, cols, a, minGap);
      return g.end <= H && (!whole || g.oneLine);
    };
    const units = fits(2.4, true)
      ? largest(max, 2.4, (a) => fits(a, true))
      : largest(max, 2.4, (a) => fits(a, false));
    const used = specGrid(k, x, y, w, cols, units, minGap).end;
    const rows = Math.ceil(SPEC.specs.length / cols);
    return specGrid(k, x, y, w, cols, units, spread(H - y, used - y, rows - 1, minGap)).els;
  };
  if (shape === 'wide') {
    const lw = W * 0.36;
    const head = detailIntro(k, lw, SPEC.title, SPEC.lead);
    const f = specFigure(k, 0, 0, lw, 13, true);
    const shift = H - f.end;
    const rx = lw + u * 7;
    const rw = W - rx;
    const ph = u * 34;
    return [
      ...top,
      ...head.els,
      hairline(k, 0, shift - u * 4, lw),
      ...f.els.map((el) => placeAt(k, el, el.y - k.box.y + shift)),
      k.image(rx, u * 11, rw, ph),
      ...fill(rx, u * 11 + ph + u * 5, rw, 2, 3.6),
    ];
  }
  const head = detailIntro(k, W, SPEC.title, SPEC.lead);
  const y0 = head.bottom + u * 5;
  // The specs in two columns as large as the room allows at the foot; the picture takes what is left above the figure.
  const specsAt = (x: number, w: number, units: number) =>
    specGrid(k, x, 0, w, 2, units, minGap).end;
  if (shape === 'square') {
    // The specs as one list down the right, as large as keeps each value to a line, spread to the foot.
    const list = (x: number, y: number, w: number) => {
      const fits = (a: number, whole: boolean) => {
        const l = specList(k, x, y, w, a, minGap);
        return l.end <= H && (!whole || l.oneLine);
      };
      const units = fits(2.4, true)
        ? largest(3.4, 2.4, (a) => fits(a, true))
        : largest(3.4, 2.4, (a) => fits(a, false));
      const used = specList(k, x, y, w, units, minGap).end;
      const g = spread(H - y, used - y, SPEC.specs.length - 1, minGap);
      return specList(k, x, y, w, units, Math.min(g, u * 4)).els;
    };
    const lw = W * 0.38;
    const f = specFigure(k, 0, 0, lw, 12, true);
    const fy = H - f.end;
    const rx = lw + u * 6;
    return [
      ...top,
      ...head.els,
      k.image(0, y0, lw, fy - u * 5 - y0),
      ...f.els.map((el) => placeAt(k, el, el.y - k.box.y + fy)),
      ...list(rx, y0, W - rx),
    ];
  }
  const roomy = H / u >= 140;
  const figUnits = roomy ? 14 : 12;
  // The figure closes the page at its foot, as on a square and a landscape page: the picture, then the specs, then it.
  const probe = specFigure(k, 0, 0, W, figUnits);
  const fy = H - probe.end;
  // The picture at least PICTURE_MIN units tall: the specs set as large as the room under it allows.
  const room = (a: number) => fy - u * 6 - (specsAt(0, W, a) + u * 5) - y0;
  const specUnits = largest(roomy ? 3.8 : 3.5, 2.6, (a) => room(a) >= u * PICTURE_MIN);
  const ph = Math.max(u * PICTURE_MIN, room(specUnits));
  const sy = y0 + ph + u * 5;
  const used = specGrid(k, 0, sy, W, 2, specUnits, minGap).end;
  const rows = Math.ceil(SPEC.specs.length / 2);
  const grid = specGrid(
    k,
    0,
    sy,
    W,
    2,
    specUnits,
    spread(fy - u * 6 - sy, used - sy, rows - 1, minGap),
  );
  return [
    ...top,
    ...head.els,
    k.image(0, y0, W, ph),
    ...grid.els,
    hairline(k, 0, fy - u * 3, W),
    ...probe.els.map((el) => placeAt(k, el, el.y - k.box.y + fy)),
  ];
}
