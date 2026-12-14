// The Design slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Design; Work Tracker 1736): the slides
// that show how ideas relate, each a framework drawn as one big graphic (a priority matrix, three circles meeting, a hub
// and its spokes, a scale between two poles, a strategy's pillars, a formula, a structure), its headline saying what the
// diagram means. Pure builders on the slide kit, in units of the slide's height, so a 16:9 slide (178 units wide) and a
// 4:3 one (133) both fit; display type steps down on the narrower slide. Every word is text an agent fills, every link is
// the canvas's own line pinned to the shapes it joins, and the accent marks the one part the diagram is about. The
// sample words follow Fieldwork, the inspection app.
import {
  createArrow,
  type Element,
  type ShapeElement,
  type TextElement,
} from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  accentShape,
  card,
  columns,
  display,
  displayTitle,
  eyebrow,
  hairline,
  HAIRLINE_FILL,
  labelPx,
  link,
  muted,
  narrowSlide,
  onAccent,
  outlined,
  slideType,
  smallLabel,
  tagPill,
  tinted,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type DesignSlideLayoutId =
  | 'slide-priority-matrix'
  | 'slide-sweet-spot'
  | 'slide-hub-spokes'
  | 'slide-spectrum-scale'
  | 'slide-pillars'
  | 'slide-formula'
  | 'slide-structure';

// ---------- The Design slides' parts

/** Type `wide` units tall on a 16:9 slide, `narrow` on a 4:3 one. */
function sized(k: Kit, wide: number, narrow: number) {
  return slideType(k, narrowSlide(k) ? narrow : wide);
}

/** An eyebrow in the quieter ink over the headline, which says what the diagram means over up to two lines. */
function head(
  k: Kit,
  kicker: string,
  title: string,
  w = k.box.width * 0.8,
  h = k.u * 17,
): Element[] {
  const { u } = k;
  return [muted(eyebrow(k, 0, 0, w, kicker)), displayTitle(k, 0, u * 7.5, w, h, title, 6.4, 5.2)];
}

/** Words drawn quieter over the accent: near white at the quieter ink's strength. */
const quietOnAccent = <E extends Element>(el: E): E => ({ ...onAccent(el), opacity: 0.85 });

const CENTRE = { textAlignX: 'center' } as const;

/** The kit's small label (bold capitals, the quieter ink) in a box of a given height, aligned as asked. */
function quietLabel(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  extra: Partial<TextElement>,
): Element {
  return muted(k.text(x, y, w, h, label, { ...slideType(k, 2.9), textBold: true, ...extra }));
}

// ---------- The layouts

const QUADRANTS = [
  ['QUICK WINS', 'Do these first', ['Photo sync', 'PDF templates']],
  ['BIG BETS', 'Plan them properly', ['Client portal', 'Public API']],
  ['FILL-INS', 'Fit them in', ['Dark mode', 'CSV export']],
  ['MONEY PITS', 'Say no for now', ['Desktop app', 'Custom fonts']],
] as const;

/** Priority Matrix: down the left an eyebrow, the headline, a lead and, over a hairline at the foot, where the ideas
 *  came from; down the right four quadrants under their effort and beside their impact, each its name, where it sits
 *  and two ideas: Quick Wins solid in the accent, Big Bets and Fill-ins on soft cards, Money Pits outlined and quieter. */
export function priorityMatrixSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const colW = W * (narrow ? 0.34 : 0.31);
  const axisW = u * (narrow ? 15.5 : 21);
  const gx = colW + u * (narrow ? 4 : 6) + axisW;
  const gw = W - gx;
  const top = u * 7;
  const gap = u * 1.6;
  const qw = (gw - gap) / 2;
  const qh = (H - top - gap) / 2;
  const pad = u * (narrow ? 3.4 : 4);
  const footTop = u * 78;
  const els: Element[] = [
    muted(eyebrow(k, 0, 0, colW, 'PRIORITIES · 2027')),
    displayTitle(k, 0, u * 7.5, colW, u * 34, 'Two quick wins first, then the portal', 6.4, 5.2),
    // The lead level with the lower row of quadrants, so it lines up with Fill-ins rather than floating.
    muted(
      k.text(
        0,
        top + qh + gap,
        colW,
        footTop - top - qh - gap - u * 3,
        'Ten ideas from the field, placed by the good they do and the work they take.',
        sized(k, 3.4, 2.9),
      ),
    ),
    hairline(k, 0, footTop, colW),
    smallLabel(k, 0, footTop + u * 3, colW, 'PLACED BY'),
    k.text(0, footTop + u * 9, colW, H - footTop - u * 9, '212 inspectors, voting in November', {
      ...sized(k, 3.2, 2.8),
      textBold: true,
    }),
  ];
  // The axes: effort across the top of the columns, impact beside the rows.
  ['LESS EFFORT', 'MORE EFFORT'].forEach((label, i) =>
    els.push(smallLabel(k, gx + i * (qw + gap) + pad, 0, qw - pad, label)),
  );
  ['MORE IMPACT', 'LESS IMPACT'].forEach((label, i) =>
    els.push(
      muted(
        k.text(gx - axisW, top + i * (qh + gap), axisW - u * 1.5, qh, label, {
          ...slideType(k, narrow ? 2.4 : 2.6),
          textBold: true,
          textAlignY: 'middle',
        }),
      ),
    ),
  );
  QUADRANTS.forEach(([name, where, ideas], i) => {
    const x = gx + (i % 2) * (qw + gap);
    const y = top + Math.floor(i / 2) * (qh + gap);
    const lead = i === 0;
    const last = i === QUADRANTS.length - 1;
    const ink = lead ? onAccent : last ? muted : <E extends Element>(el: E) => el;
    const quiet = lead ? quietOnAccent : muted;
    const inner = qw - 2 * pad;
    const rowH = u * (narrow ? 6.4 : 7);
    els.push(
      lead
        ? accentShape(k, 'square', x, y, qw, qh, { borderRadius: 'lg', strokeWidth: 'none' })
        : last
          ? outlined(k, 'square', x, y, qw, qh, { borderRadius: 'lg' })
          : card(k, x, y, qw, qh),
      ink(
        k.text(x + pad, y + pad, inner, u * 5, name, {
          ...slideType(k, narrow ? 2.6 : 2.9),
          textBold: true,
        }),
      ),
      quiet(k.text(x + pad, y + pad + u * 5.5, inner, u * 5, where, sized(k, 2.7, 2.1))),
      ...ideas.map((idea, r) =>
        ink(
          k.text(x + pad, y + qh - pad - (ideas.length - r) * rowH, inner, rowH, idea, {
            ...sized(k, 3.6, 2.6),
            textBold: true,
            textAlignY: 'middle',
          }),
        ),
      ),
    );
  });
  return els;
}

const QUALITIES = [
  ['Fast', 'A report before you leave site'],
  ['Defensible', 'Every photo time-stamped'],
  ['Affordable', 'Paid per inspector'],
] as const;
// How far each circle's centre sits from the middle, as a share of its diameter.
const VENN_SPREAD = 0.3;

/** Sweet Spot: down the left an eyebrow, the headline, a lead and, over a hairline at the foot, a figure and what it
 *  counts; on the right three tinted circles overlapping, each quality named in its own part with a line under it, and
 *  the one thing that is all three in a solid accent pill where they meet. */
export function sweetSpotSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const colW = W * (narrow ? 0.36 : 0.34);
  const ax = colW + u * (narrow ? 5 : 8);
  const aw = W - ax;
  // As large as the room holds: the three span 1.57 diameters across and 1.47 down.
  const D = Math.min(aw / (1 + 2 * 0.95 * VENN_SPREAD), H / (1 + 1.55 * VENN_SPREAD));
  const r = D / 2;
  const off = D * VENN_SPREAD;
  const cx = ax + aw / 2;
  const cy = (H - D * (1 + 1.55 * VENN_SPREAD)) / 2 + r + off;
  const centres = [
    [cx, cy - off],
    [cx - off * 0.95, cy + off * 0.55],
    [cx + off * 0.95, cy + off * 0.55],
  ] as const;
  const footTop = u * 76;
  const els: Element[] = [
    muted(eyebrow(k, 0, 0, colW, 'WHY THEY SWITCH')),
    displayTitle(k, 0, u * 7.5, colW, u * 34, 'Only Fieldwork is all three at once', 6.4, 5.2),
    // The lead held to the foot of its box, just over the hairline, so it reads with the figure under it.
    muted(
      k.text(
        0,
        u * 45,
        colW,
        footTop - u * 48,
        'Rivals manage two of the three. Paper manages one.',
        {
          ...sized(k, 3.4, 2.9),
          textAlignY: 'bottom',
        },
      ),
    ),
    hairline(k, 0, footTop, colW),
    k.text(0, footTop + u * 2, colW, u * 13, '38', display(k, 9, 7.6)),
    muted(
      k.text(0, footTop + u * 15, colW, H - footTop - u * 15, 'councils switched in 2026', {
        ...sized(k, 3, 2.7),
      }),
    ),
    ...centres.map(([x, y]) =>
      tinted(k, 'circle', x - r, y - r, D, D, { opacity: 0.8, strokeWidth: 'medium' }),
    ),
  ];
  // Each quality in the part of its circle the others leave: the top one's crown, the lower two's outer halves.
  const nameH = u * 6.4;
  const lineH = u * (narrow ? 8 : 9);
  const spots = [
    [cx - r * 0.7, cy - off - r * 0.72, r * 1.4],
    [centres[1][0] - r * 0.9, centres[1][1] + r * 0.12, r * 1.05],
    [centres[2][0] - r * 0.15, centres[2][1] + r * 0.12, r * 1.05],
  ] as const;
  QUALITIES.forEach(([name, line], i) => {
    const [x, y, w] = spots[i]!;
    els.push(
      k.text(x, y, w, nameH, name, { ...sized(k, 3.8, 3.2), textBold: true, ...CENTRE }),
      muted(k.text(x, y + nameH, w, lineH, line, { ...sized(k, 2.7, 2.1), ...CENTRE })),
    );
  });
  const pw = u * (narrow ? 22 : 25);
  const ph = u * 6.4;
  els.push(tagPill(k, 'accent', cx - pw / 2, cy - ph / 2, pw, ph, 'FIELDWORK'));
  return els;
}

const READERS = [
  ['Inspectors', 'File it on site, offline'],
  ['Clients', 'Get the signed report'],
  ['Managers', 'See every visit live'],
  ['Auditors', 'Trace every photo'],
  ['Finance', 'Bill straight from it'],
] as const;
// Where each spoke leaves the hub, top to bottom.
const SPOKES = ['ne', 'ene', 'e', 'ese', 'se'] as const;

/** Hub and Spokes: an eyebrow and the headline; on the left the hub, a solid accent disc naming the one thing, a quiet
 *  line under it; down the right five spokes, each a ring on a line pinned to the hub, its name in bold and what it does
 *  with the hub (quieter), over hairlines. */
export function hubSpokesSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const top = u * 31;
  const rh = (H - top) / READERS.length;
  const D = u * (narrow ? 30 : 36);
  const cy = top + (H - top) / 2 - u * 5;
  const x0 = D + u * (narrow ? 22 : 34);
  const ring = u * 3.4;
  const textX = x0 + u * 6;
  const hub = accentShape(k, 'circle', u * 2, cy - D / 2, D, D, {
    label: 'The record',
    textBold: true,
    textSize: labelPx(k, narrow ? 3.4 : 3.8),
    strokeWidth: 'none',
  });
  const els: Element[] = [
    ...head(k, 'ONE RECORD · FIVE TEAMS', 'One record, read by everyone who needs it'),
    hub,
    muted(
      k.text(0, cy + D / 2 + u * 3, D + u * 4, u * 12, 'One per visit: photos, notes, signature', {
        ...sized(k, 2.8, 2.5),
        ...CENTRE,
      }),
    ),
  ];
  const links: Element[] = [];
  READERS.forEach(([name, what], i) => {
    const y = top + i * rh;
    const ry = y + u * 1.4 + u * 3.2 - ring / 2;
    els.push(
      hairline(k, textX, y, W - textX),
      k.text(textX, y + u * 1.4, W - textX, u * 6.2, name, {
        ...sized(k, 3.8, 3.2),
        textBold: true,
        textAlignY: 'middle',
      }),
      muted(k.text(textX, y + u * 7.6, W - textX, rh - u * 8, what, sized(k, 2.9, 2.6))),
    );
    // The ring follows its words, so the name never reads as a bullet's (a circle before a line is a bullet's dot to
    // the text slots).
    const node = outlined(k, 'circle', x0, ry, ring, ring, { strokeWidth: 'medium' });
    els.push(node);
    links.push(link(hub, SPOKES[i]!, node, 'w'));
  });
  return [...els, ...links];
}

const STOPS = [
  ['Paper', 'A clipboard, typed up later'],
  ['Spreadsheets', 'Filled in back at the office'],
  ['Form apps', 'Filled on site, no proof'],
  ['Fieldwork', 'Judged on site, filed by the app'],
  ['Automation', 'Sensors, and no inspector'],
] as const;
const WE_SIT = 3;

/** Spectrum: an eyebrow and the headline; the two poles named at the scale's ends; a tinted track across the slide with
 *  five stops on it, each an outlined ring, its name and a line under it (quieter); our stop a solid accent disc, its
 *  name in full ink and larger, a solid accent pill over it; over a hairline at the foot, what the scale says. */
export function spectrumScaleSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const poleY = u * 40;
  const trackY = u * 60;
  const trackH = u * 1.6;
  const cols = columns(W, STOPS.length, u * (narrow ? 2 : 4));
  const els: Element[] = [
    ...head(k, 'WHERE WE SIT', 'Inspectors still decide; the paperwork is gone'),
    smallLabel(k, 0, poleY, W * 0.45, '← ALL BY HAND'),
    quietLabel(k, W * 0.55, poleY, W * 0.45, u * 5, 'ALL BY MACHINE →', { textAlignX: 'right' }),
    tinted(k, 'square', 0, trackY - trackH / 2, W, trackH, { borderRadius: 'full' }),
  ];
  cols.forEach(({ at, size }, i) => {
    const [name, line] = STOPS[i]!;
    const us = i === WE_SIT;
    const mid = at + size / 2;
    const d = u * (us ? 6.4 : 4);
    const nameText = k.text(at, trackY + u * 6, size, u * 8, name, {
      ...(us ? sized(k, 4.6, 3.4) : sized(k, 3.4, 2.5)),
      textBold: true,
      ...CENTRE,
    });
    els.push(
      us ? nameText : muted(nameText),
      muted(k.text(at, trackY + u * 14.5, size, u * 12, line, { ...sized(k, 3, 2.3), ...CENTRE })),
      us
        ? accentShape(k, 'circle', mid - d / 2, trackY - d / 2, d, d, { strokeWidth: 'none' })
        : outlined(k, 'circle', mid - d / 2, trackY - d / 2, d, d, { strokeWidth: 'medium' }),
    );
    if (us) {
      const pw = u * (narrow ? 22 : 25);
      els.push(tagPill(k, 'accent', mid - pw / 2, trackY - u * 13, pw, u * 6, 'WE SIT HERE'));
    }
  });
  // What the scale says, over a hairline at the foot, level with the slide's last line.
  els.push(
    hairline(k, 0, H - u * 8.6, W),
    muted(
      k.text(
        0,
        H - u * 6,
        W,
        u * 6,
        'Every stop to the right files more for the inspector; only the last replaces them.',
        {
          ...sized(k, 3, 2.6),
          textAlignY: 'bottom',
        },
      ),
    ),
  );
  return els;
}

const PILLARS = [
  ['Speed', ['Offline on site', 'A report in minutes']],
  ['Proof', ['Dated photos', 'Signed and sealed']],
  ['Reach', ['Every UK council', 'Welsh and Gaelic']],
] as const;

/** Pillars: an eyebrow; the aim on a roof of the solid accent, its words in near white; three pillars under it on soft
 *  cards, each its name in display type and two points over hairlines; the foundation under them on an outlined band, a
 *  quiet label and what everything rests on. */
export function pillarsSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const roofTop = u * 8;
  const roofH = u * 22;
  const pTop = u * 33;
  const pH = u * 47;
  const fTop = pTop + pH + u * 3;
  const pad = u * (narrow ? 4 : 5);
  const labelW = u * (narrow ? 33 : 36);
  return [
    muted(eyebrow(k, 0, 0, W * 0.8, 'STRATEGY 2027 · THE AIM')),
    accentShape(k, 'square', 0, roofTop, W, roofH, { borderRadius: 'lg', strokeWidth: 'none' }),
    onAccent({
      ...displayTitle(
        k,
        pad,
        roofTop,
        W - 2 * pad,
        roofH,
        'Every inspection filed before the inspector leaves site',
        6.6,
        5.4,
      ),
      textAlignY: 'middle' as const,
    }),
    ...columns(W, PILLARS.length, u * 3).flatMap(({ at, size }, i) => {
      const [name, points] = PILLARS[i]!;
      const inner = size - 2 * pad;
      return [
        card(k, at, pTop, size, pH),
        k.text(at + pad, pTop + u * 4, inner, u * 10, name, display(k, 5.2, 4.4)),
        ...points.flatMap((point, r) => {
          const y = pTop + u * 18 + r * u * 14.5;
          return [
            hairline(k, at + pad, y, inner),
            k.text(at + pad, y + u * 2.4, inner, u * 10, point, {
              ...sized(k, 3.8, 2.6),
              textBold: true,
            }),
          ];
        }),
      ];
    }),
    outlined(k, 'square', 0, fTop, W, H - fTop, { borderRadius: 'lg' }),
    quietLabel(k, pad, fTop, labelW - pad, H - fTop, 'FOUNDATION', { textAlignY: 'middle' }),
    k.text(labelW, fTop, W - labelW - pad, H - fTop, 'Built with inspectors · Open about data', {
      ...sized(k, 3.4, 2.8),
      textBold: true,
      textAlignY: 'middle',
    }),
  ];
}

/** A plus or an equals centred in the gap `x`, `y`, `w`, `h`: strokes of one weight in the hairline's slate, a plus two
 *  crossed and an equals two level. Lines, not bars or an icon: an icon's line is a hairline at any size, so beside
 *  bars it read lighter, and a short label-less bar is the stray accent rule no layout draws ("No stray bars"). */
function operator(k: Kit, x: number, y: number, w: number, h: number, plus: boolean): Element[] {
  const { u } = k;
  const { x: ox, y: oy } = k.box;
  const d = Math.min(w * 0.7, u * 7);
  const cx = ox + x + w / 2;
  const cy = oy + y + h / 2;
  const r = (d * 0.72) / 2;
  const stroke = (x1: number, y1: number, x2: number, y2: number): Element => ({
    ...createArrow(Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2)),
    arrowEnds: 'none',
    strokeColor: HAIRLINE_FILL,
    strokeWidth: Math.max(2, Math.round(u * 0.9)),
  });
  if (plus) return [stroke(cx - r, cy, cx + r, cy), stroke(cx, cy - r, cx, cy + r)];
  return [-1, 1].map((side) => stroke(cx - r, cy + side * u * 1.3, cx + r, cy + side * u * 1.3));
}

const TERMS = [
  ['Offline', 'No signal needed'],
  ['Photos', 'Time-stamped and pinned'],
  ['Sign-off', 'Signed on the tablet'],
] as const;
const RESULT = ['Done on site', 'The report leaves with you'] as const;

/** Formula: an eyebrow and the headline; three terms on cards, each its word in display type held to the card's foot, a
 *  plus between them and an equals before the result (drawn, not typed), a tile in the solid accent, its word in near white; under each
 *  tile a line on it (quieter; the result's in bold). */
export function formulaSlide(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const n = TERMS.length + 1;
  const g = u * (narrow ? 8 : 11);
  const tw = (W - (n - 1) * g) / n;
  const ty = u * 38;
  const th = u * (narrow ? 24 : 26);
  const pad = u * (narrow ? 2.4 : 4);
  const els: Element[] = [
    ...head(k, 'THE FIELDWORK FORMULA', 'Three things that, together, end the paperwork'),
  ];
  [...TERMS, RESULT].forEach(([word, line], i) => {
    const x = i * (tw + g);
    const result = i === TERMS.length;
    const ink = result ? onAccent : <E extends Element>(el: E) => el;
    const lineText = k.text(x, ty + th + u * 4, tw, u * 14, line, {
      ...sized(k, 3.2, 2.3),
      ...(result ? { textBold: true } : {}),
    });
    els.push(
      result
        ? accentShape(k, 'square', x, ty, tw, th, { borderRadius: 'lg', strokeWidth: 'none' })
        : card(k, x, ty, tw, th),
      ink(
        k.text(x + pad, ty + pad, tw - 2 * pad, th - 2 * pad, word, {
          ...display(k, 5.2, 4),
          textAlignY: 'bottom',
        }),
      ),
      result ? lineText : muted(lineText),
    );
    // The operators are drawn, not typed, so the slide's text slots are its words alone: strokes of one weight in the
    // hairline's slate at full strength.
    if (i < TERMS.length) els.push(...operator(k, x + tw, ty, g, th, i < TERMS.length - 1));
  });
  return els;
}

const LEAD = ['Sam Okoro', 'Chief executive'] as const;
const TEAMS = [
  ['Field', 'Priya Shah', ['Twelve inspectors', 'North and South']],
  ['Product', 'Leo Marsh', ['Design', 'Engineering']],
  ['Customers', 'Ana Ruiz', ['Onboarding', 'Support']],
] as const;

/** Structure: an eyebrow and the headline; the lead on a card in the solid accent, centred, their name and role in near
 *  white; three teams under it on soft cards, each its name in bold and who leads it (quieter), joined to the lead by
 *  pinned lines; under each team its two parts over hairlines. */
export function structureSlide(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const lw = u * (narrow ? 40 : 46);
  const lTop = u * 30;
  const lH = u * 15;
  const tTop = u * 56;
  const tH = u * 16;
  const pad = u * 4;
  const lead = accentShape(k, 'square', (W - lw) / 2, lTop, lw, lH, {
    borderRadius: 'lg',
    strokeWidth: 'none',
  });
  const els: Element[] = [
    ...head(k, 'HOW WE ARE ORGANISED', 'Three teams, and one owner for every inspector'),
    lead,
    onAccent(
      k.text((W - lw) / 2, lTop + u * 2, lw, u * 6.4, LEAD[0], {
        ...sized(k, 3.8, 3.3),
        textBold: true,
        ...CENTRE,
      }),
    ),
    quietOnAccent(
      k.text((W - lw) / 2, lTop + u * 8.4, lw, u * 5, LEAD[1], {
        ...sized(k, 2.8, 2.5),
        ...CENTRE,
      }),
    ),
  ];
  const links: Element[] = [];
  columns(W, TEAMS.length, u * (narrow ? 5 : 8)).forEach(({ at, size }, i) => {
    const [name, who, parts] = TEAMS[i]!;
    const team: ShapeElement = card(k, at, tTop, size, tH) as ShapeElement;
    const inner = size - 2 * pad;
    els.push(
      team,
      k.text(at + pad, tTop + u * 2.2, inner, u * 6.4, name, {
        ...sized(k, 3.8, 3.3),
        textBold: true,
      }),
      muted(k.text(at + pad, tTop + u * 8.6, inner, u * 5, who, sized(k, 2.8, 2.5))),
      ...parts.flatMap((part, r) => {
        const y = tTop + tH + u * 3 + r * u * 12;
        return [
          hairline(k, at, y, size),
          k.text(at, y + u * 2.4, size, u * 7, part, { ...sized(k, 3.3, 2.8), textBold: true }),
        ];
      }),
    );
    links.push(link(lead, 's', team, 'n'));
  });
  return [...els, ...links];
}

type DesignLayout = {
  id: DesignSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const design = (
  id: DesignSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): DesignLayout => ({
  id,
  category: 'design',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Each description says what the layout is, its whenToUse when to reach for it, when not to, and what to fill in.
export const DESIGN_SLIDE_LAYOUTS: readonly DesignLayout[] = [
  design(
    'slide-priority-matrix',
    'Priority Matrix',
    'Four quadrants, the one to act on solid',
    'Ideas sorted by two measures. Not a ranking. Fill title; each quadrant, ideas.',
    priorityMatrixSlide,
  ),
  design(
    'slide-sweet-spot',
    'Sweet Spot',
    'Three circles, what meets in the middle',
    'Where three qualities meet. Not two options. Fill title; each circle, line.',
    sweetSpotSlide,
  ),
  design(
    'slide-hub-spokes',
    'Hub and Spokes',
    'One hub, five spokes, each named',
    'One thing many rely on. Not a sequence. Fill title, hub; each spoke.',
    hubSpokesSlide,
  ),
  design(
    'slide-spectrum-scale',
    'Spectrum',
    'Five stops between two poles, ours marked',
    'Where we sit on a scale. Not scores. Fill title, poles; each stop, line.',
    spectrumScaleSlide,
  ),
  design(
    'slide-pillars',
    'Pillars',
    'An aim over three pillars and a foundation',
    'A strategy on a page. Not a list. Fill the aim; each pillar, points.',
    pillarsSlide,
  ),
  design(
    'slide-formula',
    'Formula',
    'Three terms that add up to a result',
    'Parts that add up to a result. Not steps. Fill title; terms, result.',
    formulaSlide,
  ),
  design(
    'slide-structure',
    'Structure',
    'A lead over three teams and their parts',
    'Who sits under whom. Not a process. Fill title, lead; each team, parts.',
    structureSlide,
  ),
];
