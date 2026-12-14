// The Closing infographic layouts, part three (Work Tracker 1749; docs/specs/007-editor/pages-mode.md "Closing
// infographics"): Get in Touch, the ways to reach you, Resources, where to go next, and Team, the people to ask.
import type { Element, TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  accentShape,
  hairline,
  muted,
  ON_ACCENT,
  onAccent,
  onAccentQuiet,
  tinted,
} from './slide-layout-kit';
import { bold, header, kicker, roundPhoto, shapeOf, type } from './page-layout-tall-kit';
import { below } from './page-layouts-set-content';
import { accentPill, figure, largest } from './page-layouts-set-highlights';
import { detailIntro, footLine } from './page-layouts-set-detail-2';
import { sideWidth, spreadRows, textAt, wordPill } from './page-layouts-set-closing-2';
import { wordsFit } from './page-layouts-set-time-2';

/** A line icon `d` across at (x, y), in the theme's ink or, over the accent, near white. */
const icon = (k: Kit, x: number, y: number, d: number, iconId: string, onSolid = false) =>
  k.shape('icon', x, y, d, d, { iconId, ...(onSolid ? { strokeColor: ON_ACCENT } : {}) });

// ---------- Get in Touch: the one main way to reach you, and four more.

export const CONTACT = {
  header: ['Riverside Homes · Tenant services', 'Open Monday to Saturday'] as const,
  title: 'Talk to us about anything to do with your home',
  lead: 'Repairs, rent or a neighbour: one team answers, and we reply within a day.',
  main: [
    'phone',
    'Call us',
    '0300 123 4567',
    'Monday to Friday 8am to 6pm, Saturday 9am to 1pm',
  ] as const,
  ways: [
    ['mail', 'Email', 'help@riversidehomes.org', 'We reply within one working day'],
    ['globe', 'Online', 'riversidehomes.org/repairs', 'Report a repair at any time'],
    ['map-pin', 'Visit', '12 Mill Lane, Ashby', 'Tuesday and Thursday, 10am to 4pm'],
    ['message', 'Text', '07700 900 123', 'For quick questions'],
  ] as const,
  // The number first, so no line breaks inside it.
  foot: '0800 111 999 for a gas leak or a flood, at any hour',
};

/** The main way to reach you on a card solid in the accent from (x, y) across `w`: an icon beside its kicker, the
 *  number in display type and the hours, in near white. Returns them and where the card ends. */
function mainCard(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const [iconId, label, value, hours] = CONTACT.main;
  const pad = u * 4.5;
  const iw = w - pad * 2;
  const d = u * 4.5;
  const kick = onAccentQuiet(kicker(k, x + pad + d + u * 2, y + pad, iw - d - u * 2, label));
  const num = onAccent(figure(k, x + pad, y + pad + u * 6.5, iw, value, units));
  const hrs = onAccentQuiet(
    textAt(k, true, x + pad, below(k, num) + u * 1, iw, hours, type(k, 2.9)),
  );
  const end = below(k, hrs) + pad;
  return {
    els: [
      accentShape(k, 'square', x, y, w, end - y, { borderRadius: 'md', strokeWidth: 'none' }),
      icon(k, x + pad, y + pad, d, iconId, true),
      kick,
      num,
      hrs,
    ] as Element[],
    end,
  };
}

/** One more way from (x, y) across `w` at `units`: over a hairline an icon on a tinted disc, its kicker, the value in
 *  bold and a line (quieter). */
function way(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  units: number,
  bal: boolean,
  split = false,
) {
  const { u } = k;
  const [iconId, label, value, note] = CONTACT.ways[i]!;
  const d = u * units * 2.2;
  const tx = x + d + u * 3;
  // Split (a tall page's full-width row), the line sits at the right, level with the value; else under it.
  const tw = (split ? x + w * 0.58 : x + w) - tx;
  const kick = kicker(k, tx, y + u * 1.5, tw, label);
  const v = textAt(k, bal, tx, y + u * 6, tw, value, bold(k, units));
  const nx = split ? x + w * 0.6 : tx;
  const nw = x + w - nx;
  const n = muted(
    textAt(
      k,
      bal,
      nx,
      split ? v.y - k.box.y : below(k, v) + u * 0.6,
      nw,
      note,
      type(k, units * 0.78),
    ),
  );
  return {
    els: [
      hairline(k, x, y, w),
      tinted(k, 'circle', x, y + u * 2.5, d, d),
      icon(k, x + d * 0.25, y + u * 2.5 + d * 0.25, d * 0.5, iconId),
      kick,
      v,
      n,
    ] as Element[],
    end: Math.max(below(k, n), below(k, v), y + u * 2.5 + d),
  };
}

/** Get in Touch: a header line, the title (what they can talk to you about) and a lead, the main way on a card solid in
 *  the accent, four more down the page and the urgent line at the foot; a square and a landscape page set the title and
 *  the card down the left and the four ways and the foot down the right. */
export function contactPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...CONTACT.header);
  const tall = shape === 'tall';
  const lw = tall ? W : sideWidth(k);
  const head = detailIntro(k, lw, CONTACT.title, CONTACT.lead);
  // The card as large as up to its size keeps it in the top two fifths of a tall page, so the four ways keep their type.
  const cy = head.bottom + u * 5;
  const cardAt = (a: number) => mainCard(k, 0, cy, lw, a);
  const card = tall ? cardAt(largest(9, 5, (a) => cardAt(a).end <= H * 0.42)) : cardAt(7);
  const rx = tall ? 0 : lw + u * 7;
  const rw = W - rx;
  const foot = footLine(k, rx, rw, CONTACT.foot, true);
  const n = CONTACT.ways.length;
  // One way to a row, so an address or a long email keeps its type.
  const y0 = tall ? card.end + u * 6 : u * 11;
  const rows = spreadRows(n, y0, foot.top - u * 4, tall ? 3.6 : 3.4, u * 2, (i, a, y, bal) =>
    way(k, i, rx, y, rw, a, bal, tall),
  );
  return [...top, ...head.els, ...card.els, ...rows, ...foot.els];
}

// ---------- Resources: one to start with, four more.

export const RESOURCES = {
  header: ['Small Charity Network · Grant writing', 'Week 6 of 6'] as const,
  title: 'Where to go next with your first grant bid',
  lead: 'Everything from the course, and four more free places to learn.',
  pill: 'Start here',
  first: [
    'Template',
    'The two-page bid template',
    'Fill it in before you write a word of the bid.',
    'smallcharities.org/template',
  ] as const,
  more: [
    ['Video', 'How funders read a bid, in 12 minutes', 'smallcharities.org/watch'],
    ['Checklist', 'Twenty checks before you press send', 'smallcharities.org/checks'],
    ['Directory', 'Funders open to bids this year', 'fundersonline.org.uk'],
    ['Community', 'A bid clinic on the first Tuesday', 'smallcharities.org/clinic'],
  ] as const,
  foot: 'Stuck on a bid? A mentor answers at ask@smallcharities.org',
};

/** The resource to start with on a tinted panel from (x, y) across `w`: the accent Start Here pill and its kind, its title
 *  in bold display type, why and its address. Returns them and where the panel ends. */
function firstPanel(k: Kit, x: number, y: number, w: number, units: number) {
  const { u } = k;
  const [kind, title, why, link] = RESOURCES.first;
  const pad = u * 4;
  const iw = w - pad * 2;
  const pill = accentPill(k, x + pad, y + pad, RESOURCES.pill.toUpperCase(), 2.5);
  // Its kind beside the pill, level with it; under it where the panel is too narrow for both.
  const kx = pill.x - k.box.x + pill.width + u * 2.5;
  const beside = kicker(k, kx, y + pad + (pill.height - u * 4.5) / 2, x + w - pad - kx, kind);
  const fits = wordsFit(beside as TextElement);
  const kd = fits ? beside : kicker(k, x + pad, y + pad + pill.height + u * 2, iw, kind);
  const ty = fits ? y + pad + pill.height + u * 2.5 : below(k, kd as TextElement) + u * 0.5;
  const t = textAt(k, true, x + pad, ty, iw, title, bold(k, units));
  const wy = textAt(k, true, x + pad, below(k, t) + u * 1.2, iw, why, type(k, units * 0.62));
  const l = textAt(k, true, x + pad, below(k, wy) + u * 1.5, iw, link, bold(k, units * 0.56));
  const end = below(k, l) + pad;
  return {
    els: [
      tinted(k, 'square', x, y, w, end - y, { borderRadius: 'md' }),
      pill,
      kd,
      t,
      wy,
      l,
    ] as Element[],
    end,
  };
}

/** One more resource from (x, y) across `w` at `units`: over a hairline its kind in an outlined pill, and beside it its
 *  title in bold over its address (quieter). */
function more(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  kw: number,
  units: number,
  bal: boolean,
) {
  const { u } = k;
  const [kind, title, link] = RESOURCES.more[i]!;
  const longest = Math.max(...RESOURCES.more.map((m) => m[0].length));
  const pu = Math.min(units * 0.62, (kw - u * 7) / (longest * 0.62) / u);
  const pill = wordPill(k, 'outline', x, y + u * 2, kind.toUpperCase(), pu);
  const tx = x + kw;
  const t = textAt(k, bal, tx, y + u * 1.8, x + w - tx, title, bold(k, units));
  const l = muted(
    textAt(k, bal, tx, below(k, t) + u * 0.6, x + w - tx, link, type(k, units * 0.8)),
  );
  return { els: [hairline(k, x, y, w), pill, t, l] as Element[], end: below(k, l) };
}

/** Resources: a header line, the title (what the resources help them do) and a lead, the one to start with on a tinted
 *  panel under an accent Start Here pill, four more spread down the page and where to ask at the foot; a square and a
 *  landscape page set the title and the panel down the left and the four and the foot down the right. */
export function resourcesPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...RESOURCES.header);
  const tall = shape === 'tall';
  const lw = tall ? W : sideWidth(k);
  const head = detailIntro(k, lw, RESOURCES.title, RESOURCES.lead);
  // The panel as large as up to its size leaves the four room under it (on a tall page) or fits the column.
  const py = head.bottom + u * 5;
  const room = tall ? H * 0.54 : H;
  const panel = firstPanel(
    k,
    0,
    py,
    lw,
    largest(tall ? 4.6 : 4.2, 2.6, (a) => firstPanel(k, 0, py, lw, a).end <= room),
  );
  const rx = tall ? 0 : lw + u * 7;
  const rw = W - rx;
  const foot = footLine(k, rx, rw, RESOURCES.foot);
  const kw = Math.max(u * 21, rw * 0.26);
  const y0 = tall ? panel.end + u * 6 : u * 11;
  const max = tall ? (H / u >= 140 ? 3.8 : 3.5) : 3.4;
  const rows = spreadRows(
    RESOURCES.more.length,
    y0,
    foot.top - u * 4,
    max,
    u * 2.5,
    (i, a, y, bal) => more(k, i, rx, y, rw, kw, a, bal),
  );
  return [...top, ...head.els, ...panel.els, ...rows, ...foot.els];
}

// ---------- Team: six people and what to ask each.

export const TEAM = {
  header: ['Harbour Desk · Front of house', 'Ask any of us'] as const,
  title: 'Six people who keep the space running',
  lead: 'Find us at the front desk, or ask in the members’ chat.',
  ask: 'Ask about',
  people: [
    ['Amara Okafor', 'Community lead', 'Events and new members'],
    ['Tom Reyes', 'Building manager', 'Keys, lockers and repairs'],
    ['Lena Fischer', 'Front desk', 'Rooms and bookings'],
    ['Sam Patel', 'Front desk', 'Post and parcels'],
    ['Mia Chen', 'Finance', 'Invoices and plans'],
    ['Jon Ade', 'IT and printing', 'Wifi and the printers'],
  ] as const,
  foot: 'The front desk is staffed 8am to 6pm, Monday to Friday',
};

/** One person from (x, y) across `w` at `units`: over a hairline a round photo frame beside their name in bold, their
 *  role (quieter), Ask About and what to ask them in bold. */
function person(k: Kit, i: number, x: number, y: number, w: number, units: number, bal: boolean) {
  const { u } = k;
  const [name, role, ask] = TEAM.people[i]!;
  const d = u * units * 3.6;
  const py = y + u * 2.5;
  const tx = x + d + u * 3;
  const tw = x + w - tx;
  const nm = textAt(k, bal, tx, py, tw, name, bold(k, units));
  const rl = muted(textAt(k, bal, tx, below(k, nm) + u * 0.3, tw, role, type(k, units * 0.8)));
  const kk = kicker(k, tx, below(k, rl) + u * 1.2, tw, TEAM.ask);
  const as = textAt(k, bal, tx, below(k, kk as never), tw, ask, bold(k, units * 0.85));
  return {
    els: [hairline(k, x, y, w), roundPhoto(k, x, py, d), nm, rl, kk, as] as Element[],
    end: Math.max(below(k, as), py + d),
  };
}

/** Team: a header line, the title (what the team does) and a lead, six people two by three (three by two on a landscape
 *  page), each a round photo beside their name, role and what to ask them, spread down the page, and where to find them
 *  at the foot. */
export function teamPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...TEAM.header);
  const tall = shape === 'tall';
  const head = detailIntro(k, tall ? W : W * 0.7, TEAM.title, TEAM.lead);
  const foot = footLine(k, 0, W, TEAM.foot);
  // Three across only on a landscape page: a square's third is too narrow for a name, a role and what to ask.
  const cols = shape === 'wide' ? 3 : 2;
  const gap = u * (shape === 'wide' ? 4 : 5);
  const cw = (W - gap * (cols - 1)) / cols;
  const max = tall ? (H / u >= 140 ? 3.8 : 3.5) : 3.2;
  const rows = spreadRows(
    TEAM.people.length / cols,
    head.bottom + u * 5,
    foot.top - u * 4,
    max,
    u * 2.5,
    (r, a, y, bal) => {
      const cells = Array.from({ length: cols }, (_, c) =>
        person(k, r * cols + c, c * (cw + gap), y, cw, a, bal),
      );
      return { els: cells.flatMap((c) => c.els), end: Math.max(...cells.map((c) => c.end)) };
    },
  );
  return [...top, ...head.els, ...rows, ...foot.els];
}
