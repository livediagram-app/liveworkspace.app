// The Design infographic layouts, part two (Work Tracker 1747; docs/specs/007-editor/pages-mode.md "Design
// infographics"): Spectrum, where options sit on one scale and where we sit, and Org Chart, who sits under whom.
import type { Element, ShapeElement, TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  accentShape,
  hairline,
  markerPill,
  muted,
  onAccent,
  onAccentQuiet,
  tinted,
  uprightHairline,
} from './slide-layout-kit';
import { bold, facts, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block, stackedFacts } from './page-layouts-set-content';
import { largest } from './page-layouts-set-highlights';
import { spread, wordsFit } from './page-layouts-set-time-2';

/** Whether each word of a text fits its box with a tenth to spare: the canvas keeps a little room inside a box, so a
 *  word measured right at its width may still break between its letters. */
export const wordsFitSafely = (el: TextElement) => wordsFit({ ...el, width: el.width * 0.9 });
import { designIntro, designTitle, factsColumnTop } from './page-layouts-set-design-2';

// ---------- Spectrum: where options sit on one scale between two poles, and where we sit.

export const SCALE = {
  header: ['Hertford Housing Co-op', 'How we decide'] as const,
  title: 'Members and the board now decide together',
  lead: 'Five ways a co-op can make its decisions, from telling members to giving every household a vote.',
  poles: ['The board decides', 'Members decide'] as const,
  stops: [
    ['Inform', 'We tell members what was decided'],
    ['Consult', 'We ask, then the board decides'],
    ['Involve', 'Members shape the options'],
    ['Collaborate', 'Members and the board decide together'],
    ['Members decide', 'Every household has a vote'],
  ] as const,
  // The stop we sit at: a solid accent disc, its name larger and in full ink, We Sit Here under it.
  here: 3,
  pill: 'WE SIT HERE',
  next: ['Next step', 'A vote on every rent change from April 2027'] as const,
};

const TRACK_UNITS = 1.8;
const RING_UNITS = 4.4;
const DISC_UNITS = 8;
const PILL = { w: 24, h: 5 };

/** A stop's mark on the track, centred on (cx, cy): an outlined ring, or ours a solid accent disc. */
function stopMark(k: Kit, i: number, cx: number, cy: number): ShapeElement {
  const d = k.u * (i === SCALE.here ? DISC_UNITS : RING_UNITS);
  if (i === SCALE.here)
    return accentShape(k, 'circle', cx - d / 2, cy - d / 2, d, d, { strokeWidth: 'none' });
  // A tinted disc with the preset's own border: it sits over the track, which runs on under it.
  return tinted(k, 'circle', cx - d / 2, cy - d / 2, d, d, { strokeWidth: 'medium' });
}

/** The tinted track down the page, centred on `x`, from `y`, `len` long. */
function trackBar(k: Kit, x: number, y: number, len: number) {
  const t = k.u * TRACK_UNITS;
  return tinted(k, 'square', x - t / 2, y, t, len, { borderRadius: 'full' });
}

/** A stop's words from (x, y), `w` wide (its name `nameW`), at `units`: its name in bold (quieter, ours larger in full
 *  ink) and its line, quieter. Returns them, the name and where they end. */
function stopWords(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  units: number,
  nameW: number,
) {
  const [name, line] = SCALE.stops[i]!;
  const ours = i === SCALE.here;
  const n = block(k, x, y, nameW, name, bold(k, ours ? units * 1.3 : units));
  const l = muted(block(k, x, below(k, n), w, line, type(k, units * 0.85)));
  return { els: [ours ? n : muted(n), l] as Element[], name: n, end: below(k, l) };
}

/** The scale down the page from `y` to `end`: a pole above and below, five stops at even steps on a tinted track, each
 *  its mark and its words beside it; ours with We Sit Here at the end of its name's line. */
function scaleDown(k: Kit, x: number, y: number, W: number, end: number): Element[] {
  const { u } = k;
  const trackX = x + (u * DISC_UNITS) / 2;
  const tx = x + u * (DISC_UNITS + 5);
  const tw = x + W - tx;
  const pw = u * PILL.w;
  // Ours shares its name's line with We Sit Here; its line under runs the full width.
  const nameW = (i: number) => (i === SCALE.here ? tw - pw - u * 3 : tw);
  const t0 = y + u * 8;
  const n = SCALE.stops.length;
  const last = n - 1;
  // The last stop sits high enough that its words end clear of the bottom pole.
  const geometry = (a: number) => {
    const w = stopWords(k, last, tx, 0, tw, a, nameW(last));
    const t1 = end - u * 7 - (w.end - w.name.height / 2);
    return { t1, step: (t1 - t0) / (n - 1) };
  };
  // Each stop's words start level with its mark and end before the next one's.
  const units = largest(5, 2.8, (a) => {
    const { step } = geometry(a);
    return SCALE.stops.every((_, i) => {
      const w = stopWords(k, i, tx, 0, tw, a, nameW(i));
      return w.end <= step - u * 2.5 && wordsFitSafely(w.name);
    });
  });
  const { t1, step } = geometry(units);
  const els: Element[] = [
    kicker(k, x, y, W, SCALE.poles[0]),
    kicker(k, x, end - u * 4.5, W, SCALE.poles[1]),
  ];
  const marks: Element[] = [trackBar(k, trackX, t0, t1 - t0)];
  SCALE.stops.forEach((_, i) => {
    const cy = t0 + i * step;
    const words = stopWords(k, i, tx, 0, tw, units, nameW(i));
    // The name's middle level with the mark.
    const shift = Math.round(cy - words.name.height / 2);
    els.push(...words.els.map((el) => ('y' in el ? { ...el, y: el.y + shift } : el)));
    if (i === SCALE.here)
      els.push(markerPill(k, x + W - pw / 2, cy - (u * PILL.h) / 2, pw, u * PILL.h, SCALE.pill));
    marks.push(stopMark(k, i, trackX, cy));
  });
  return [...els, ...marks];
}

/** What follows from where we sit, at the foot from `y`: a hairline over its label and the step in bold. */
const nextStep = (k: Kit, y: number, w: number) => {
  const label = muted(block(k, 0, y, w, SCALE.next[0], type(k, 2.9)));
  const step = block(k, 0, below(k, label) + k.u * 0.5, w, SCALE.next[1], bold(k, 3.4));
  return { els: [hairline(k, 0, y - k.u * 4, w), label, step], height: below(k, step) - y };
};

/** Spectrum: a header line, the title and a lead, the scale down the page with our stop in the accent and We Sit Here,
 *  and the next step at the foot. A square drops the lead and the next step; a landscape page sets the title, lead and
 *  next step down the left and the scale down the right. */
export function spectrumPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const els: Element[] = [...header(k, ...SCALE.header)];
  if (shape === 'square') {
    const head = designTitle(k, W, SCALE.title);
    return [...els, ...head.els, ...scaleDown(k, 0, head.bottom + u * 4, W, H)];
  }
  if (shape === 'wide') {
    const cw = W * 0.36;
    const head = designIntro(k, cw, SCALE.title, SCALE.lead);
    const foot = nextStep(k, 0, cw);
    const sx = cw + u * 8;
    return [
      ...els,
      ...head.els,
      ...nextStep(k, H - foot.height, cw).els,
      ...scaleDown(k, sx, u * 12, W - sx, H),
    ];
  }
  const head = designIntro(k, W, SCALE.title, SCALE.lead);
  const foot = nextStep(k, 0, W);
  const footY = H - foot.height;
  return [
    ...els,
    ...head.els,
    ...scaleDown(k, 0, head.bottom + u * 7, W, footY - u * 8),
    ...nextStep(k, footY, W).els,
  ];
}

// ---------- Org Chart: who sits under whom, one lead over three teams.

export const ORG = {
  header: ['Bramley Summer Fair', 'Committee 2027'] as const,
  title: 'Who runs the Summer Fair',
  lead: 'One chair, three teams and eight volunteers. Ask any of us on the day.',
  chair: ['Hannah Brooks', 'Fair chair'] as const,
  teams: [
    [
      'Stalls',
      'Led by Priya Nair',
      [
        ['Tom Akhtar', 'Food stalls'],
        ['Grace Lee', 'Crafts and books'],
        ['Sam Ortiz', 'Tombola'],
      ],
    ],
    [
      'Music',
      'Led by Dan Whitfield',
      [
        ['Ines Duarte', 'Bandstand'],
        ['Kofi Mensah', 'Sound and power'],
      ],
    ],
    [
      'Volunteers',
      'Led by Ruth Daly',
      [
        ['Leo Novak', 'Rotas'],
        ['Mei Tan', 'First aid'],
        ['Cara Doyle', 'Litter pick'],
      ],
    ],
  ] as const,
  facts: [
    ['Volunteers', '11'],
    ['Fair day', 'Sat 10 July'],
    ['Meet at', 'The bandstand'],
  ] as const,
};

/** The chair's card centred in (x, w) from `y`: solid in the accent, the name in bold over the role, near white. */
function chairCard(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const cw = Math.min(w, u * 46);
  const cx = x + (w - cw) / 2;
  const pad = u * 3;
  const centre = { textAlignX: 'center' as const };
  const n = block(k, cx + pad, y + pad, cw - pad * 2, ORG.chair[0], {
    ...bold(k, units * 1.2),
    ...centre,
  });
  const r = block(k, cx + pad, below(k, n), cw - pad * 2, ORG.chair[1], {
    ...type(k, units * 0.85),
    ...centre,
  });
  const h = below(k, r) - y + pad;
  const card = accentShape(k, 'square', cx, y, cw, h, { borderRadius: 'md', strokeWidth: 'none' });
  return { card, els: [card, onAccent(n), onAccentQuiet(r)] as Element[], end: y + h };
}

/** A team's card at (x, y), `w` wide: tinted, the team in bold over who leads it, quieter. */
function teamCard(k: Kit, i: number, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const [name, led] = ORG.teams[i]!;
  const pad = u * 2.6;
  const n = block(k, x + pad, y + pad, w - pad * 2, name, bold(k, units * 1.1));
  const l = muted(block(k, x + pad, below(k, n), w - pad * 2, led, type(k, units * 0.8)));
  const h = below(k, l) - y + pad;
  const card = tinted(k, 'square', x, y, w, h, { borderRadius: 'md' });
  return { card, els: [card, n, l] as Element[], end: y + h };
}

/** A team's people under its card from `y`, each over a hairline: the name in bold and the job, quieter. `gap` spaces
 *  the rows. Returns them and where they end. */
function people(k: Kit, i: number, x: number, y: number, w: number, units: number, gap: number) {
  const { u } = k;
  const els: Element[] = [];
  let at = y;
  for (const [name, job] of ORG.teams[i]![2]) {
    const n = block(k, x, at + u * 1.6, w, name, bold(k, units));
    const j = muted(block(k, x, below(k, n), w, job, type(k, units * 0.8)));
    els.push(hairline(k, x, at, w), n, j);
    at = below(k, j) + gap;
  }
  return { els, end: at - gap };
}

/** The chart in (x, y, w) to `end`: the chair's card, links to three team cards, each team's people under it, at the
 *  largest type that fits, the people's rows spread over the room left. */
function orgChart(k: Kit, x: number, y: number, w: number, end: number): Element[] {
  const { u } = k;
  const gap = u * 3;
  const cw = (w - gap * 2) / 3;
  const drop = u * 9;
  const build = (a: number, rowGap: number) => {
    const chair = chairCard(k, x, y, w, a);
    const ty = chair.end + drop;
    const cards = ORG.teams.map((_, i) => teamCard(k, i, x + i * (cw + gap), ty, cw, a));
    const cardsEnd = Math.max(...cards.map((c) => c.end));
    const rows = ORG.teams.map((_, i) =>
      people(k, i, x + i * (cw + gap), cardsEnd + u * 3, cw, a, rowGap),
    );
    return { chair, cards, rows, end: Math.max(...rows.map((r) => r.end)), cardsEnd };
  };
  // Every name keeps its words whole in its card or column.
  const whole = (els: Element[]) =>
    els.every((el) => el.type !== 'text' || !el.textBold || wordsFitSafely(el));
  const units = largest(3.8, 2, (a) => {
    const c = build(a, u * 2);
    return (
      c.end <= end &&
      whole([...c.chair.els, ...c.cards.flatMap((t) => t.els), ...c.rows.flatMap((r) => r.els)])
    );
  });
  const tight = build(units, u * 2);
  // The longest team's rows spread down to the foot.
  const most = Math.max(...ORG.teams.map((t) => t[2].length));
  const rowGap = Math.min(
    u * 6,
    spread(end - tight.cardsEnd - u * 3, tight.end - tight.cardsEnd - u * 3, most - 1, u * 2),
  );
  const chart = build(units, rowGap);
  // The reporting lines: down from the chair, across over the teams, and down into each team's card.
  const mid = chart.chair.end + drop / 2;
  const first = x + cw / 2;
  const last = x + 2 * (cw + gap) + cw / 2;
  const lines = [
    uprightHairline(k, x + w / 2, chart.chair.end, drop / 2),
    hairline(k, first, mid, last - first),
    ...ORG.teams.map((_, i) => uprightHairline(k, first + i * (cw + gap), mid, drop / 2)),
  ];
  // Team cards share the tallest one's height, so the three read as one row.
  const cardH = chart.cardsEnd - (chart.chair.end + drop);
  return [
    ...lines,
    ...chart.chair.els,
    ...chart.cards.flatMap((c) => [{ ...c.card, height: Math.round(cardH) }, ...c.els.slice(1)]),
    ...chart.rows.flatMap((r) => r.els),
  ];
}

/** Org Chart: a header line, the title and a lead, the chair's card in the accent joined to three team cards, each
 *  team's people under it, and three labelled facts. A square drops the lead and the facts; a landscape page sets the
 *  title, lead and facts down the left. */
export function orgChartPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const els: Element[] = [...header(k, ...ORG.header)];
  if (shape === 'wide') {
    const cw = W * 0.28;
    const head = designIntro(k, cw, ORG.title, ORG.lead);
    const gx = cw + u * 7;
    return [
      ...els,
      ...head.els,
      ...stackedFacts(k, 0, factsColumnTop(k), cw, ORG.facts, H),
      ...orgChart(k, gx, u * 12, W - gx, H),
    ];
  }
  if (shape === 'square') {
    const head = designTitle(k, W, ORG.title);
    return [...els, ...head.els, ...orgChart(k, 0, head.bottom + u * 5, W, H)];
  }
  const head = designIntro(k, W, ORG.title, ORG.lead);
  const factsY = H - u * 10;
  return [
    ...els,
    ...head.els,
    ...orgChart(k, 0, head.bottom + u * 6, W, factsY - u * 9),
    ...facts(k, 0, factsY, W, ORG.facts),
  ];
}
