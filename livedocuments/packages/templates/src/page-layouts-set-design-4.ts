// The Design infographic layouts, part three (Work Tracker 1747; docs/specs/007-editor/pages-mode.md "Design
// infographics"): Hub and Spokes, one thing at the centre and what relies on it; Pillars, a strategy as a building; and
// Pyramid, levels that each rest on the one below.
import type { Anchor, Element, TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  accentShape,
  hairline,
  link,
  muted,
  onAccent,
  onAccentQuiet,
  outlined,
} from './slide-layout-kit';
import { bold, facts, header, shapeOf, type } from './page-layout-tall-kit';
import { below, block, stackedFacts } from './page-layouts-set-content';
import { largest } from './page-layouts-set-highlights';
import {
  designIntro,
  designTitle,
  factsColumnTop,
  partInk,
  partPanel,
  balancedWidth,
  placed,
  wordsFitSafely as wordsFit,
} from './page-layouts-set-design-2';

// ---------- Hub and Spokes: one thing at the centre and what relies on it.

export const HUB = {
  header: ['Ashby Library', 'Annual report 2026'] as const,
  title: 'One library, six partners, one town',
  lead: 'Six partners rely on us every week, and each one sends people our way.',
  hub: ['The library', 'Ashby, since 1906'] as const,
  // Down the left, then down the right: each partner and what it does with the hub.
  spokes: [
    ['Schools', 'Class visits every week'],
    ['Job club', 'CVs checked on Tuesdays'],
    ['Care homes', 'Books delivered every month'],
    ['Food bank', 'Drop-offs in the foyer'],
    ['Book groups', 'Nine groups, all ages'],
    ['The council', 'Advice desk on Fridays'],
  ] as const,
  facts: [
    ['Visits a year', '212,000'],
    ['Partners', '6'],
    ['Open', 'Mon to Sat'],
  ] as const,
};

// Where each spoke leaves the hub: the left three, then the right three, top to bottom.
const HUB_ANCHORS: readonly Anchor[] = ['nw', 'w', 'sw', 'ne', 'e', 'se'];
const RING_UNITS = 3.6;

/** A spoke's words, `w` wide at `units`: its name in bold and what it does with the hub, quieter, set to the right of
 *  `x` (or ending at it, right-aligned, on the left side). */
function spokeWords(k: Kit, i: number, x: number, w: number, units: number, left: boolean) {
  const [name, what] = HUB.spokes[i]!;
  const align = left ? { textAlignX: 'right' as const } : {};
  const n = block(k, x, 0, w, name, { ...bold(k, units), ...align });
  // The line kept from ending on a word alone, narrowed toward the spoke (a left one is set to its right edge).
  const lineProps = { ...type(k, units * 0.8), ...align };
  const lw = balancedWidth(k, w, what, lineProps);
  const l = muted(block(k, left ? x + w - lw : x, 0, lw, what, lineProps));
  return { n, l, h: n.height + l.height };
}

/** The hub and its six spokes in (x, y, w, h): the hub a solid accent disc naming the one thing, three spokes either
 *  side on links fanning out from it, each a ring beside its words. */
function hubAndSpokes(k: Kit, x: number, y: number, w: number, h: number): Element[] {
  const { u } = k;
  const D = Math.min(w * 0.28, h * 0.42);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ring = u * RING_UNITS;
  // The rings sit a little out from the hub, the top and bottom ones pulled in, so the links fan.
  const reach = u * 5;
  const tw = (w - D) / 2 - reach - ring - u * 2.5;
  const units = largest(4.4, 2.6, (a) =>
    HUB.spokes.every((_, i) => {
      const s = spokeWords(k, i, 0, tw, a, i < 3);
      // Each spoke's words keep clear of the next one's, rows being at most a hub's width apart.
      return s.h <= Math.min(h / 3, D * 0.95) - u * 1.5 && wordsFit(s.n);
    }),
  );
  const hub = accentShape(k, 'circle', cx - D / 2, cy - D / 2, D, D, { strokeWidth: 'none' });
  const centre = { textAlignX: 'center' as const };
  const inner = D * 0.78;
  const hubName = (a: number) =>
    block(k, cx - inner / 2, 0, inner, HUB.hub[0], { ...bold(k, a), ...centre });
  const hn = hubName(largest(Math.min(6, D / u / 6), 2.4, (a) => wordsFit(hubName(a))));
  // The hub's line kept from ending on a word alone, narrowed about the centre.
  const lineProps = { ...type(k, Math.min(3.2, D / u / 10)), ...centre };
  const hw = balancedWidth(k, inner, HUB.hub[1], lineProps);
  const hl = block(k, cx - hw / 2, 0, hw, HUB.hub[1], lineProps);
  const hy = cy - (hn.height + hl.height) / 2;
  const els: Element[] = [
    hub,
    onAccent(placed(k, hn, hy)),
    onAccentQuiet(placed(k, hl, hy + hn.height)),
  ];
  const tallest = Math.max(...HUB.spokes.map((_, i) => spokeWords(k, i, 0, tw, units, i < 3).h));
  const dy = Math.min((h - tallest) / 2, D * 0.95);
  const links: Element[] = [];
  HUB.spokes.forEach((_, i) => {
    const left = i < 3;
    const row = i % 3;
    const ry = cy + (row - 1) * dy;
    const inset = row === 1 ? 0 : u * 3;
    const rx = left ? cx - D / 2 - reach - ring + inset : cx + D / 2 + reach - inset;
    const tx = left ? rx - u * 2.5 - tw : rx + ring + u * 2.5;
    const s = spokeWords(k, i, tx, tw, units, left);
    const top = ry - s.h / 2;
    const node = outlined(k, 'circle', rx, ry - ring / 2, ring, ring, { strokeWidth: 'medium' });
    // The ring follows its words, so the name never reads as a bullet's dot to the text slots.
    els.push(placed(k, s.n, top), placed(k, s.l, top + s.n.height), node);
    links.push(link(hub, HUB_ANCHORS[i]!, node, left ? 'e' : 'w'));
  });
  return [...els, ...links];
}

/** Hub and Spokes: a header line, the title and a lead, the hub and its six spokes, and three labelled facts. A square
 *  drops the lead; a landscape page sets the title, lead and facts down the left. */
export function hubSpokesPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const els: Element[] = [...header(k, ...HUB.header)];
  if (shape === 'wide') {
    const cw = W * 0.3;
    const head = designIntro(k, cw, HUB.title, HUB.lead);
    const gx = cw + u * 4;
    return [
      ...els,
      ...head.els,
      ...stackedFacts(k, 0, factsColumnTop(k), cw, HUB.facts, H),
      ...hubAndSpokes(k, gx, u * 10, W - gx, H - u * 10),
    ];
  }
  const head =
    shape === 'square' ? designTitle(k, W, HUB.title) : designIntro(k, W, HUB.title, HUB.lead);
  const factsY = H - u * 10;
  const gy = head.bottom + u * 4;
  return [
    ...els,
    ...head.els,
    ...hubAndSpokes(k, 0, gy, W, factsY - u * 8 - gy),
    ...facts(k, 0, factsY, W, HUB.facts),
  ];
}

// ---------- Pillars: a strategy as a building, the aim the roof.

export const PILLARS = {
  header: ['Hartley Green School', 'Plan 2027 to 2030'] as const,
  title: 'Our three-year reading plan',
  lead: 'Three things we do every week, resting on the one we never let slip.',
  aim: ['Our aim by 2030', 'Every child reads well by nine'] as const,
  // Each pillar's name one word, so it never breaks with a word alone on any page or in the export.
  pillars: [
    ['Teaching', 'Phonics in every class', 'Coaching for every teacher'],
    ['Reading', 'Twenty minutes every day', 'Library visits every week'],
    ['Families', 'Books home every Friday', 'Reading cafés for parents'],
  ] as const,
  base: ['Built on', 'Safe, happy classrooms where every child is known'] as const,
};

/** The roof across (x, y, w): a pediment and a band in the solid accent, the aim's kicker and the aim on the band in
 *  near white (a `compact` roof, a square's, drops the kicker and lowers the pediment). Returns them and where the band
 *  ends. */
function roof(k: Kit, x: number, y: number, w: number, units: number, compact: boolean) {
  const { u } = k;
  const peak = Math.min(u * (compact ? 5 : 8), w * 0.07);
  const pad = u * 3.5;
  const centre = { textAlignX: 'center' as const };
  const by = y + peak;
  const kick = block(k, x + pad, by + pad * 0.6, w - pad * 2, PILLARS.aim[0], {
    ...bold(k, 2.4),
    textCase: 'upper',
    letterSpacing: 0.12,
    ...centre,
  });
  const aimY = compact ? by + pad * 0.8 : below(k, kick) + u * 0.6;
  // The aim never ends on a word alone: its box narrows, centred on the roof, until its last line keeps two.
  const aimProps = { ...bold(k, units), ...centre };
  const aw = balancedWidth(k, w - pad * 2, PILLARS.aim[1], aimProps);
  const aim = block(k, x + (w - aw) / 2, aimY, aw, PILLARS.aim[1], aimProps);
  const end = below(k, aim) + pad * 0.8;
  const pediment = k.shape('triangle', x, y, w, peak + u * 0.4, {
    label: '',
    colorPreset: 'bold',
    strokeColor: undefined,
    strokeWidth: 'none',
  });
  return {
    els: [
      pediment,
      accentShape(k, 'square', x, by, w, end - by, { borderRadius: 'sm', strokeWidth: 'none' }),
      ...(compact ? [] : [onAccentQuiet(kick)]),
      onAccent(aim),
    ] as Element[],
    end,
  };
}

/** The foundation across (0, `end` up), `w` wide: an outlined band, its label in tracked capitals over what everything
 *  rests on, in bold. Returns them and where it starts. */
function foundation(k: Kit, x: number, end: number, w: number, units: number) {
  const { u } = k;
  const pad = u * 3;
  const centre = { textAlignX: 'center' as const };
  const kick = block(k, x + pad, 0, w - pad * 2, PILLARS.base[0], {
    ...bold(k, 2.3),
    textCase: 'upper',
    letterSpacing: 0.12,
    ...centre,
  });
  // Kept from ending on a word alone, in no more lines, still centred.
  const baseProps = { ...bold(k, units), ...centre };
  const bw = balancedWidth(k, w - pad * 2, PILLARS.base[1], baseProps, true);
  const what = block(k, x + pad + (w - pad * 2 - bw) / 2, 0, bw, PILLARS.base[1], baseProps);
  const h = pad * 1.6 + kick.height + what.height;
  const top = end - h;
  return {
    els: [
      outlined(k, 'square', x, top, w, h, { borderRadius: 'sm', strokeWidth: 'medium' }),
      muted(placed(k, kick, top + pad * 0.8)),
      placed(k, what, top + pad * 0.8 + kick.height),
    ] as Element[],
    top,
  };
}

/** A pillar at (x, y), `w` by `h` (`compact`: its first point only): a tinted column, its name in bold at the top and
 *  its points in bold over hairlines, spread evenly down the shaft so the column reads full. Whether they fit. */
function pillar(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  h: number,
  units: number,
  compact: boolean,
  nameLines = 2,
) {
  const { u } = k;
  const [name, ...all] = PILLARS.pillars[i]!;
  // A compact pillar (a square's) keeps its first point.
  const points = compact ? all.slice(0, 1) : all;
  const pad = u * 2.6;
  const tw = w - pad * 2;
  // The name's box keeps room for `nameLines` (two where the pillar has the height), so a longer name written in through
  // the text slots ("The right person") wraps in it at the layout's size instead of shrinking to small print.
  const n = block(k, x + pad, y + pad, tw, name, bold(k, units * 1.25), nameLines);
  // Each point kept from ending on a word alone, in no more lines.
  const texts = points.map((p) =>
    block(k, x + pad, 0, balancedWidth(k, tw, p, bold(k, units), true), p, bold(k, units)),
  );
  // Each point sits under its hairline; the room left is shared equally above each point and under the last.
  const step = u * 1.4;
  const top = below(k, n);
  const used = texts.reduce((sum, t) => sum + t.height + step, 0);
  const gap = (y + h - pad - top - used) / (texts.length + 1);
  const rows: Element[] = [];
  let at = top + gap;
  for (const t of texts) {
    rows.push(hairline(k, x + pad, at, tw), placed(k, t, at + step));
    at += step + t.height + gap;
  }
  return {
    els: [partPanel(k, 'tint', x, y, w, h), n, ...rows] as Element[],
    // The points keep at least a step clear of the name and of each other.
    fits: gap >= u * 1.5 && wordsFit(n),
  };
}

/** The building in (0, y, w) to `end`: the roof, three pillars, the foundation, each at the largest type that fits. */
function building(k: Kit, x: number, y: number, w: number, end: number): Element[] {
  const { u } = k;
  const compact = shapeOf(k) === 'square';
  const aimUnits = Math.min(5.6, w / u / 17);
  const r = roof(k, x, y, w, aimUnits, compact);
  const base = foundation(k, x, end, w, 3.4);
  const inset = u * 3;
  const gap = u * 3;
  const pw = (w - inset * 2 - gap * 2) / 3;
  const py = r.end + u * 2;
  const ph = base.top - u * 2 - py;
  const at = (i: number) => x + inset + i * (pw + gap);
  const fitAll = (a: number, lines: number) =>
    PILLARS.pillars.every((_, i) => pillar(k, i, at(i), py, pw, ph, a, compact, lines).fits);
  // Room for a two-line name where the pillars hold it at some size (A4, a square, a post); else one (a landscape page's
  // short pillars).
  const fitted = (lines: number) => largest(4.6, 2.4, (a) => fitAll(a, lines));
  const two = fitted(2);
  const nameLines = fitAll(two, 2) ? 2 : 1;
  const units = nameLines === 2 ? two : fitted(1);
  return [
    ...r.els,
    ...PILLARS.pillars.flatMap(
      (_, i) => pillar(k, i, at(i), py, pw, ph, units, compact, nameLines).els,
    ),
    ...base.els,
  ];
}

/** Pillars: a header line, the title and a lead, and the building: the aim on a roof in the accent, three pillars on
 *  tinted columns and the foundation on an outlined band at the foot. A square drops the lead; a landscape page sets
 *  the title and lead down the left and the building beside them. */
export function pillarsPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const els: Element[] = [...header(k, ...PILLARS.header)];
  if (shape === 'wide') {
    const cw = W * 0.33;
    const bx = cw + u * 7;
    return [
      ...els,
      ...designIntro(k, cw, PILLARS.title, PILLARS.lead).els,
      ...building(k, bx, u * 12, W - bx, H),
    ];
  }
  const head =
    shape === 'square'
      ? designTitle(k, W, PILLARS.title)
      : designIntro(k, W, PILLARS.title, PILLARS.lead);
  return [
    ...els,
    ...head.els,
    ...building(k, 0, head.bottom + u * (shape === 'tall' ? 7 : 4), W, H),
  ];
}

// ---------- Pyramid: levels that each rest on the one below, the peak the point of it all.

export const PYRAMID = {
  header: ['Northfield Council · People team', 'Team health guide'] as const,
  title: 'What great teams are built on',
  lead: 'Five things the best teams have, each resting on the one below it.',
  // Peak first: each level's name and what it means.
  tiers: [
    ['Impact', 'Work that matters to people outside the team'],
    ['Meaning', 'Each person cares about their part of it'],
    ['Clarity', 'Everyone knows the goal and their own role'],
    ['Dependability', 'People do what they said they would, on time'],
    ['Safety', 'Anyone can speak up without fear'],
  ] as const,
  foot: ['Start at the bottom', 'From a study of 180 teams over two years'] as const,
};

// The peak's width as a share of the base's.
const PEAK_SHARE = 0.34;

/** A tier's name centred in its block `w` wide at `units`, bold. */
const tierName = (k: Kit, i: number, x: number, w: number, units: number): TextElement =>
  block(k, x, 0, w, PYRAMID.tiers[i]![0], { ...bold(k, units), textAlignX: 'center' });

/** The pyramid in (x, y, w, h) with its key from `kx` to the right edge: five tiers stacked and centred, each narrower
 *  than the one under it, the peak solid in the accent; beside each, level with it, what it means over a hairline. */
function pyramid(k: Kit, x: number, y: number, pw: number, h: number, kx: number) {
  const { width: W } = k.box;
  const { u } = k;
  const n = PYRAMID.tiers.length;
  const gap = u * 1.6;
  const th = (h - gap * (n - 1)) / n;
  const tierW = (i: number) => pw * (PEAK_SHARE + ((1 - PEAK_SHARE) * i) / (n - 1));
  const pad = u * 2;
  // Every name at one size: the largest at which each fits its tier, its longest word on a line.
  const names = largest(5.2, 2.4, (a) =>
    PYRAMID.tiers.every((_, i) => {
      const el = tierName(k, i, 0, tierW(i) - pad * 2, a);
      return el.height <= th - pad && wordsFit(el);
    }),
  );
  const kw = W - kx;
  // A level's line at `a`, its box narrowed so its last line never holds a word alone.
  const keyLine = (what: string, a: number) =>
    block(k, kx, 0, balancedWidth(k, kw, what, bold(k, a)), what, bold(k, a));
  const keyUnits = largest(3.6, 2.2, (a) =>
    PYRAMID.tiers.every((t) => keyLine(t[1], a).height <= th - u * 2),
  );
  const els: Element[] = [];
  PYRAMID.tiers.forEach(([, what], i) => {
    const ty = y + i * (th + gap);
    const tw = tierW(i);
    const tx = x + (pw - tw) / 2;
    const tone = i === 0 ? 'accent' : 'tint';
    const nm = tierName(k, i, tx + pad, tw - pad * 2, names);
    const key = keyLine(what, keyUnits);
    els.push(
      partPanel(k, tone, tx, ty, tw, th),
      partInk(tone, placed(k, nm, ty + (th - nm.height) / 2)),
      hairline(k, kx, ty, kw),
      placed(k, key, ty + u * 1.6),
    );
  });
  return els;
}

/** The foot: a hairline, where to start in bold and the source, quieter, ending at the page's foot, `w` wide. */
function pyramidFoot(k: Kit, x: number, w: number) {
  const { height: H } = k.box;
  const { u } = k;
  const s = block(k, x, 0, w, PYRAMID.foot[0], bold(k, 3.4));
  const src = block(k, x, 0, w, PYRAMID.foot[1], type(k, 2.8));
  const top = H - s.height - src.height;
  return {
    els: [
      hairline(k, x, top - u * 3, w),
      placed(k, s, top),
      muted(placed(k, src, top + s.height)),
    ] as Element[],
    top: top - u * 3,
  };
}

/** Pyramid: a header line, the title and a lead, the five tiers with their key beside them, and where to start with the
 *  source at the foot. A square drops the lead; a landscape page sets the title, lead and foot down the left. */
export function pyramidPage(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const els: Element[] = [...header(k, ...PYRAMID.header)];
  if (shape === 'wide') {
    const cw = W * 0.3;
    const head = designIntro(k, cw, PYRAMID.title, PYRAMID.lead);
    const foot = pyramidFoot(k, 0, cw);
    const px = cw + u * 7;
    const pw = (W - px) * 0.55;
    return [
      ...els,
      ...head.els,
      ...foot.els,
      ...pyramid(k, px, u * 12, pw, k.box.height - u * 12, px + pw + u * 5),
    ];
  }
  const head =
    shape === 'square'
      ? designTitle(k, W, PYRAMID.title)
      : designIntro(k, W, PYRAMID.title, PYRAMID.lead);
  const foot = pyramidFoot(k, 0, W);
  const py = head.bottom + u * (shape === 'tall' ? 7 : 5);
  const pw = W * 0.54;
  return [
    ...els,
    ...head.els,
    ...pyramid(k, 0, py, pw, foot.top - u * 5 - py, pw + u * 5),
    ...foot.els,
  ];
}
