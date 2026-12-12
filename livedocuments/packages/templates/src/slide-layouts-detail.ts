// The Detail slide layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Detail; Work Tracker 1737): the slides
// that lay out detail to read up close, each built for one job (three options weighed, two things head to head,
// features in ticks and crosses, plans to choose from, a SWOT, a persona, a spec sheet), each headline saying what the
// detail decides or shows. Pure builders on the slide kit, in units of the slide's height, so a 16:9 slide (178 units
// wide) and a 4:3 one (133) both fit; display type steps down on the narrower slide. Every value is text an agent fills,
// the feature grid one real table an author edits cell by cell, and words over the solid accent are near white
// (ON_ACCENT). The sample words follow Fieldwork, the inspection app.
import { createTable, type Element, type TableElement } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  accentDot,
  accentShape,
  accentTick,
  card,
  columns,
  display,
  displayTitle,
  eyebrow,
  hairline,
  labelPx,
  lead,
  muted,
  narrowSlide,
  ON_ACCENT,
  onAccent,
  outlined,
  slideType,
  smallLabel,
  tagPill,
  uprightHairline,
} from './slide-layout-kit';
import type { LayoutCategoryId } from './layout-categories';

export type DetailSlideLayoutId =
  | 'slide-options-compared'
  | 'slide-head-to-head'
  | 'slide-feature-matrix'
  | 'slide-pricing-plans'
  | 'slide-swot'
  | 'slide-persona'
  | 'slide-spec-sheet';

// ---------- The Detail slides' parts

/** Type `wide` units tall on a 16:9 slide, `narrow` on a 4:3 one. */
function sized(k: Kit, wide: number, narrow: number) {
  return slideType(k, narrowSlide(k) ? narrow : wide);
}

/** An eyebrow in the quieter ink over the headline, which says what the detail decides over up to two lines. */
function head(k: Kit, kicker: string, title: string, w = k.box.width * 0.84): Element[] {
  const { u } = k;
  return [
    muted(eyebrow(k, 0, 0, w, kicker)),
    displayTitle(k, 0, u * 7.5, w, u * 17, title, 6.4, 5.2),
  ];
}

// ---------- The layouts

const OPTIONS = ['Stay in-house', 'Managed cloud', 'Hybrid'] as const;
const CRITERIA = [
  ['Cost a year', ['£180k', '£92k', '£140k']],
  ['Time to move', ['None', '3 months', '6 months']],
  ['Risk', ['Ageing kit', 'Low', 'Two systems']],
  ['Who runs it', ['Our team', 'The provider', 'Both']],
] as const;
const PICKED = 1;

/** Options Compared: an eyebrow and the headline; the criteria down the left; three options across, each named over its
 *  column; four rows over hairlines, the recommended column on a soft card under a solid accent pill, its values bold
 *  and a step larger. */
export function optionsComparedSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const lx = u * (narrow ? 27 : 32);
  const cw = (W - lx) / OPTIONS.length;
  const pad = u * (narrow ? 3 : 4);
  const top = u * 31;
  const namesTop = top + u * 6.4;
  // Every option's name gets room for three lines at its size, so a long name typed into any column wraps the same way
  // (none shrinks while its neighbours wrap).
  const namesH = u * 13.6;
  const rowsTop = namesTop + namesH + u * 1.2;
  const rh = (H - rowsTop) / CRITERIA.length;
  const colX = (i: number) => lx + i * cw + pad;
  const els: Element[] = [
    ...head(
      k,
      'DECISION · WHERE OUR REPORTS LIVE',
      'Move to a managed cloud: half the cost, live by spring',
    ),
    card(k, lx + PICKED * cw, top - u * 1.5, cw, H - top + u * 1.5),
    tagPill(
      k,
      'accent',
      colX(PICKED),
      top + u * 0.5,
      Math.min(cw - 2 * pad, u * 30),
      u * 5.4,
      'RECOMMENDED',
    ),
  ];
  OPTIONS.forEach((name, i) => {
    els.push(
      k.text(colX(i), namesTop, cw - 2 * pad, namesH, name, {
        ...sized(k, 3.6, 2.8),
        textBold: true,
        textAlignY: 'bottom',
      }),
    );
  });
  CRITERIA.forEach(([criterion, values], r) => {
    const y = rowsTop + r * rh;
    els.push(
      hairline(k, 0, y, W),
      muted(
        k.text(0, y + u * 0.6, lx - u * 3, rh - u * 1.2, criterion, {
          ...sized(k, 3, 2.5),
          textBold: true,
          textAlignY: 'middle',
        }),
      ),
    );
    values.forEach((value, i) => {
      const picked = i === PICKED;
      els.push(
        k.text(colX(i), y + u * 0.6, cw - 2 * pad, rh - u * 1.2, value, {
          ...(picked ? sized(k, 4.4, 3.6) : sized(k, 3.6, 3.1)),
          ...(picked ? { textBold: true } : {}),
          textAlignY: 'middle',
        }),
      );
    });
  });
  return els;
}

// Each point: what it is, the left thing's value, the right thing's, and which side wins it (0 left, 1 right).
const POINTS = [
  ['Time per report', '2 hours', '25 minutes', 1],
  ['Mistakes found later', '1 in 8', '1 in 60', 1],
  ['Cost per inspector', 'Nothing', '£12 a month', 0],
  ['Photos', 'Printed apart', 'In the report', 1],
  ['Client has it', 'Next week', 'Same day', 1],
] as const;

/** Head to Head: an eyebrow and the headline; the two names either side of a centre spine, each with its wins under it;
 *  five rows over hairlines, the point named in the spine, the left value set right and the right value set left, the
 *  winner's in bold beside an accent dot and the loser's quieter. */
export function headToHeadSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const mid = W / 2;
  const sw = u * (narrow ? 36 : 45);
  const gap = u * 5.5;
  const sideW = mid - sw / 2 - gap;
  const rx = mid + sw / 2 + gap;
  const top = u * 31;
  const rowsTop = u * 47;
  const rh = (H - rowsTop) / POINTS.length;
  const wins = [0, 1].map((side) => POINTS.filter((p) => p[3] === side).length);
  const right = { textAlignX: 'right' } as const;
  const nameType = { ...sized(k, 4.6, 3.8), textBold: true };
  const winsText = (side: 0 | 1, x: number, extra = {}) => {
    const el = k.text(
      x,
      top + u * 7,
      sideW,
      u * 5.4,
      `${wins[side]} ${wins[side] === 1 ? 'win' : 'wins'}`,
      {
        ...sized(k, 3, 2.7),
        ...extra,
      },
    );
    return wins[side]! >= wins[1 - side]! ? { ...el, textBold: true } : muted(el);
  };
  const els: Element[] = [
    ...head(
      k,
      'PAPER FORMS VS FIELDWORK',
      'Fieldwork wins four points of five, and costs £12 a month',
    ),
    k.text(0, top, sideW, u * 7, 'Paper forms', { ...nameType, ...right }),
    k.text(rx, top, sideW, u * 7, 'Fieldwork', nameType),
    winsText(0, 0, right),
    winsText(1, rx),
  ];
  const dots: Element[] = [];
  POINTS.forEach(([point, left, rightValue, winner], r) => {
    const y = rowsTop + r * rh;
    const value = (x: number, label: string, won: boolean, extra = {}) => {
      const el = k.text(x, y + u * 0.6, sideW, rh - u * 1.2, label, {
        ...sized(k, 4.2, 3.4),
        textAlignY: 'middle',
        ...extra,
      });
      return won ? { ...el, textBold: true } : muted(el);
    };
    els.push(
      hairline(k, 0, y, W),
      value(0, left, winner === 0, right),
      muted(
        k.text(mid - sw / 2, y + u * 0.6, sw, rh - u * 1.2, point, {
          ...sized(k, 3, 2.4),
          textBold: true,
          textAlignX: 'center',
          textAlignY: 'middle',
        }),
      ),
      value(rx, rightValue, winner === 1),
    );
    // The winner's dot, set in the gap on its side of the spine; added after the words, so no value reads as a bullet.
    const d = u * 2.2;
    dots.push(accentDot(k, winner === 1 ? rx - gap / 2 - d / 2 : sideW + gap / 2 - d / 2, y, rh));
  });
  return [...els, ...dots];
}

const FEATURES = [
  ['', 'Solo', 'Team', 'Council'],
  ['Offline reports', '✓', '✓', '✓'],
  ['Branded PDFs', '✗', '✓', '✓'],
  ['Client portal', '✗', '✓', '✓'],
  ['SSO and audit log', '✗', '✗', '✓'],
  ['Price a month', '£0', '£12', '£9'],
] as const;
const FEATURED = 2;

/** One table of ticks and crosses filling a box: a quiet header row, features down the left, read as rows, the
 *  featured column in a soft wash with its words in bold, the last row (the price) in bold. */
function featureTable(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  rows: readonly (readonly string[])[],
  featured: number,
): TableElement {
  const cols = rows[0]?.length ?? 1;
  const last = rows.length - 1;
  return {
    ...createTable(0, 0),
    x: Math.round(k.box.x + x),
    y: Math.round(k.box.y + y),
    width: Math.round(w),
    height: Math.round(h),
    cells: rows.map((r) => [...r]),
    colWidths: [Math.round(w * 0.4), ...Array.from({ length: cols - 1 }, () => null)],
    headerRow: true,
    headerColumn: false,
    headerFill: 'transparent',
    tableRules: 'rows',
    padding: 'lg',
    zebra: false,
    textSize: labelPx(k, 3.5),
    cellStyles: rows.map((r, ri) =>
      r.map((_, c) => ({
        alignX: c === 0 ? ('left' as const) : ('center' as const),
        ...(ri === 0 ? { textSize: labelPx(k, 2.7), bold: true } : {}),
        ...(ri > 0 && (c === featured || ri === last) ? { bold: true } : {}),
      })),
    ),
    highlightColumn: featured,
  };
}

/** Feature Matrix: down the left an eyebrow, the headline, a lead and, over a hairline at the foot, a note on the prices;
 *  down the right one table of ticks and crosses, the featured plan's column washed. */
export function featureMatrixSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const colW = W * (narrow ? 0.36 : 0.32);
  const tx = colW + u * (narrow ? 6 : 10);
  // On the table's last rule, so the note on the prices sits in the price row's band, level with it.
  const footTop = (H * (FEATURES.length - 1)) / FEATURES.length;
  return [
    muted(eyebrow(k, 0, 0, colW, 'PLANS COMPARED')),
    displayTitle(k, 0, u * 7.5, colW, u * 34, 'Team has all a council office needs', 6.4, 5.2),
    lead(k, 0, u * 44, colW, u * 24, 'Branded reports and a client portal for every inspector.'),
    hairline(k, 0, footTop, colW),
    muted(
      k.text(0, footTop, colW, H - footTop, 'Per inspector a month, billed yearly.', {
        ...sized(k, 2.8, 2.5),
        textAlignY: 'middle',
      }),
    ),
    featureTable(k, tx, 0, W - tx, H, FEATURES, FEATURED),
  ];
}

const PLANS = [
  [
    'Solo',
    '£0',
    'One inspector, trying it',
    ['Offline reports', 'Five reports a month', 'Email support'],
  ],
  [
    'Team',
    '£12',
    'A practice of up to fifty',
    ['Unlimited reports', 'Branded PDFs', 'Client portal'],
  ],
  [
    'Council',
    '£9',
    'Fifty inspectors or more',
    ['All of Team', 'SSO and audit log', 'A named contact'],
  ],
] as const;
const POPULAR = 1;

/** Pricing Plans: an eyebrow and the headline; three plan cards, each its name, its price in display type, who it is for
 *  and three things it includes beside ticks; the popular one solid in the accent, taller, its words near white under a
 *  near-white outlined Most Popular pill. */
export function pricingPlansSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const pad = u * (narrow ? 4 : 5);
  const raised = u * 29;
  const y0 = u * 40;
  const tick = u * 3.6;
  const els: Element[] = [
    ...head(
      k,
      'PRICING · PER INSPECTOR A MONTH',
      'Most practices choose Team: every report and a client portal for £12',
    ),
  ];
  columns(W, PLANS.length, u * (narrow ? 4 : 6)).forEach(({ at, size }, i) => {
    const [name, price, who, items] = PLANS[i]!;
    const popular = i === POPULAR;
    const top = popular ? raised : raised + u * 5;
    const x = at + pad;
    const w = size - 2 * pad;
    const ink = popular ? onAccent : <E extends Element>(el: E) => el;
    els.push(
      popular
        ? accentShape(k, 'square', at, top, size, H - top, {
            borderRadius: 'lg',
            strokeWidth: 'none',
          })
        : card(k, at, top, size, H - top),
    );
    if (popular) {
      els.push(
        outlined(k, 'square', x, raised + u * 3.2, Math.min(w, u * 26), u * 5, {
          label: 'MOST POPULAR',
          borderRadius: 'full',
          textBold: true,
          textSize: labelPx(k, 2.4),
          strokeColor: ON_ACCENT,
          textColor: ON_ACCENT,
        }),
      );
    }
    els.push(
      ink(k.text(x, y0, w, u * 6, name, { ...sized(k, 3.8, 3.2), textBold: true })),
      ink(k.text(x, y0 + u * 6, w, u * 17, price, { ...display(k, 13, 10), textAlignY: 'middle' })),
      muted(ink(k.text(x, y0 + u * 23.5, w, u * 8, who, sized(k, 2.7, 2.4)))),
    );
    items.forEach((item, r) => {
      const y = y0 + u * 33 + r * u * 8.4;
      els.push(
        ...accentTick(k, x, y + (u * 7 - tick) / 2, tick),
        ink(
          k.text(x + tick + u * 2.4, y, w - tick - u * 2.4, u * 7, item, {
            ...sized(k, 3, 2.4),
            textAlignY: 'middle',
          }),
        ),
      );
    });
  });
  return els;
}

const SWOT = [
  ['S', 'Strengths', ['Works offline, anywhere', 'Reports in minutes', 'Loved by inspectors']],
  ['W', 'Weaknesses', ['A small sales team', 'Few integrations']],
  ['O', 'Opportunities', ['Irish councils going digital', 'A housing safety law in 2028']],
  ['T', 'Threats', ['A cheaper US rival', 'Council budget cuts']],
] as const;
// The quadrants the headline names, their tiles solid in the accent.
const LEADING = new Set([0, 3]);

/** SWOT: an eyebrow and the headline; Helpful and Harmful over two columns, In and Out beside two rows; four quadrants
 *  on a hairline cross, each a letter tile (the two the headline names solid in the accent, the others outlined), its
 *  name in bold and its points in the quieter ink. */
export function swotSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const lx = u * (narrow ? 12 : 13);
  const top = u * 32;
  const gy = top + u * 6.5;
  const cw = (W - lx) / 2;
  const rh = (H - gy) / 2;
  const tile = u * 8.4;
  const gap = u * 5;
  const els: Element[] = [
    ...head(
      k,
      'FIELDWORK · SWOT · AUTUMN 2027',
      'Offline is our edge, and a cheaper rival is the risk to watch',
    ),
    smallLabel(k, lx, top, cw - gap, 'HELPFUL'),
    smallLabel(k, lx + cw + gap, top, cw - gap, 'HARMFUL'),
    smallLabel(k, 0, gy + u * 2.2, lx - u * 2, 'IN'),
    smallLabel(k, 0, gy + rh + u * 4.2, lx - u * 2, 'OUT'),
    hairline(k, lx, gy + rh, W - lx),
    uprightHairline(k, lx + cw, gy, H - gy),
  ];
  SWOT.forEach(([letter, name, points], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = lx + col * (cw + gap);
    const y = gy + row * rh + (row ? u * 4 : u * 1);
    const w = cw - gap - tile - u * 3;
    const words = {
      label: letter,
      textBold: true,
      textSize: labelPx(k, 4.4),
      borderRadius: 'md' as const,
    };
    els.push(
      k.text(x + tile + u * 3, y, w, tile, name, {
        ...sized(k, 3.8, 3.2),
        textBold: true,
        textAlignY: 'middle',
      }),
      ...points.map((point, r) =>
        muted(
          k.text(
            x + tile + u * 3,
            y + tile + u * 1 + r * u * 5.8,
            w,
            u * 5.6,
            point,
            sized(k, 2.9, 2.3),
          ),
        ),
      ),
      // The tile after its words, so a name never reads as a bullet's.
      LEADING.has(i)
        ? accentShape(k, 'square', x, y, tile, tile, { ...words, strokeWidth: 'none' })
        : outlined(k, 'square', x, y, tile, tile, { ...words, strokeWidth: 'medium' }),
    );
  });
  return els;
}

const NEEDS = [
  ['GOALS', 'Finish each report on site, before the next visit'],
  ['FRUSTRATIONS', 'No signal in basements; photos lost in email'],
  ['NEEDS FROM US', 'Forms that work offline and sync later'],
] as const;

/** Persona: a tall picture frame down the left; down the right an eyebrow, the name in display type, their role, a quote
 *  in bold set large, three labelled needs over a hairline and a quiet line of facts over another. */
export function personaSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const pw = u * (narrow ? 40 : 52);
  const x0 = pw + u * (narrow ? 8 : 10);
  const w = W - x0;
  const needsTop = u * 55;
  const factsTop = u * 87;
  return [
    { ...k.image(0, 0, pw, H), borderRadius: 'lg' as const },
    muted(eyebrow(k, x0, 0, w, 'PERSONA · WHO WE BUILD FOR')),
    k.text(x0, u * 7, w, u * 10, 'Dana Whitfield', { ...display(k, 7, 6), textAlignY: 'middle' }),
    muted(
      k.text(x0, u * 17.5, w, u * 5.5, 'Housing inspector, Northgate Council', sized(k, 3.2, 2.8)),
    ),
    k.text(
      x0,
      u * 27,
      w,
      u * 22,
      '“I spend an hour every evening typing up what I saw that day.”',
      { ...sized(k, 5.8, 4.6), textBold: true, textAlignY: 'top' },
    ),
    hairline(k, x0, needsTop, w),
    ...columns(w, NEEDS.length, u * (narrow ? 4 : 5)).flatMap(({ at, size }, i) => {
      const [label, value] = NEEDS[i]!;
      return [
        muted(
          k.text(x0 + at, needsTop + u * 3, size, u * 5, label, {
            ...sized(k, 2.9, 2.2),
            textBold: true,
          }),
        ),
        k.text(x0 + at, needsTop + u * 8.5, size, factsTop - needsTop - u * 10, value, {
          ...sized(k, 3.4, 2.6),
          textBold: true,
          textAlignY: 'top',
        }),
      ];
    }),
    hairline(k, x0, factsTop, w),
    muted(
      k.text(
        x0,
        factsTop + u * 2.5,
        w,
        H - factsTop - u * 2.5,
        'Aged 41 · 18 inspections a week · works from a tablet',
        {
          ...sized(k, 2.8, 2.4),
          textAlignY: 'middle',
        },
      ),
    ),
  ];
}

const SPECS = [
  ['SCREEN', '10.1 in, 800 nits'],
  ['WEIGHT', '690 g, case on'],
  ['TOUGHNESS', 'IP68, 1.8 m drops'],
  ['CAMERA', '48 MP with flash'],
  ['CONNECTIVITY', '5G and Wi-Fi 6E'],
  ['STORAGE', '256 GB, SD slot'],
  ['WARRANTY', '3 years, on site'],
  ['PRICE', '£649 a tablet'],
] as const;

/** Spec Sheet: down the left an eyebrow, the name as the headline, a lead and, over a hairline at the foot, the headline
 *  figure in display type and what it measures; down the right eight specifications in two columns, each over a
 *  hairline, its label in small bold capitals over its value in bold. */
export function specSheetSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const narrow = narrowSlide(k);
  const colW = W * (narrow ? 0.4 : 0.34);
  const x0 = colW + u * (narrow ? 7 : 12);
  const footTop = u * 60;
  const rows = SPECS.length / 2;
  const rh = H / rows;
  const els: Element[] = [
    muted(eyebrow(k, 0, 0, colW, 'TABLET · SPECS')),
    displayTitle(k, 0, u * 7.5, colW, u * 22, 'Rugged 10', 7, 5.6),
    lead(k, 0, u * 31, colW, u * 18, 'The tablet built for basements, farms and rain.'),
    hairline(k, 0, footTop, colW),
    k.text(0, footTop + u * 2, colW, u * 22, '14 h', {
      ...display(k, 16, 13),
      textAlignY: 'middle',
    }),
    muted(
      k.text(
        0,
        footTop + u * 25,
        colW,
        H - footTop - u * 25,
        'of battery on one charge',
        sized(k, 3.2, 2.8),
      ),
    ),
  ];
  // Row by row, so the specs read (and fill) left to right as they are listed.
  const cols = columns(W - x0, 2, u * (narrow ? 5 : 7));
  for (let r = 0; r < rows; r += 1) {
    cols.forEach(({ at, size }, c) => {
      const [label, value] = SPECS[r * 2 + c]!;
      const y = r * rh;
      els.push(
        hairline(k, x0 + at, y, size),
        smallLabel(k, x0 + at, y + u * 3, size, label),
        k.text(x0 + at, y + u * 8.5, size, rh - u * 9.5, value, {
          ...sized(k, 4, 2.8),
          textBold: true,
          textAlignY: 'top',
        }),
      );
    });
  }
  return els;
}

type DetailLayout = {
  id: DetailSlideLayoutId;
  category: LayoutCategoryId;
  label: string;
  description: string;
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

const detail = (
  id: DetailSlideLayoutId,
  label: string,
  description: string,
  whenToUse: string,
  build: (k: Kit) => Element[],
): DetailLayout => ({
  id,
  category: 'detail',
  label,
  description,
  whenToUse,
  build: (b) => build(kit(b)),
});

// Each description says what the layout is, its whenToUse when to reach for it, when not to, and what to fill in.
export const DETAIL_SLIDE_LAYOUTS: readonly DetailLayout[] = [
  detail(
    'slide-options-compared',
    'Options Compared',
    'Three options on criteria, one picked',
    'Three options, one pick. Not two things. Fill title; each option, values.',
    optionsComparedSlide,
  ),
  detail(
    'slide-head-to-head',
    'Head to Head',
    'Two things on five points, the right winning all but the third',
    'Two things, 5 points; left wins point 3 only. Not three. Fill names, wins, points.',
    headToHeadSlide,
  ),
  detail(
    'slide-feature-matrix',
    'Feature Matrix',
    'Features in ticks across plans',
    'Features in ticks across plans. Not prices alone. Fill title, lead, table.',
    featureMatrixSlide,
  ),
  detail(
    'slide-pricing-plans',
    'Pricing Plans',
    'Three plans, the popular one solid',
    'Plans with prices. Not features. Fill title; each plan, price, items.',
    pricingPlansSlide,
  ),
  detail(
    'slide-swot',
    'SWOT',
    'Four quadrants, helpful and harmful',
    'A SWOT review. Not effort and impact. Fill title; each quadrant, points.',
    swotSlide,
  ),
  detail(
    'slide-persona',
    'Persona',
    'A portrait, their words, their needs',
    'One person we serve. Not a team. Fill name, role, quote, needs, facts.',
    personaSlide,
  ),
  detail(
    'slide-spec-sheet',
    'Spec Sheet',
    'A name, a hero figure, eight specs',
    'Specs of one thing. Not options. Fill name, lead, figure; each spec.',
    specSheetSlide,
  ),
];
