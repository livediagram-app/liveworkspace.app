// The Media infographic layouts built for Work Tracker 1743 (docs/specs/007-editor/pages-mode.md "Layouts", Media): the
// page a picture or a video leads (a poster, a story in photos, an invitation, a product, a gallery, a photo explained, a
// video), each with the picture as the largest thing on the page. Pure builders on the page kit, the tall-page parts
// (page-layout-tall-kit.ts) and the Content set's stacking parts, laid out in units of the page's short side, so a tall
// page, a square and a landscape page each get their own arrangement; never shared with a slide builder. The words are
// sized to their lines and laid out from the foot up, and the picture takes the room that is left, so a longer title
// takes room from the picture rather than running off the page. Words over a picture sit on a dark scrim in near-white
// ink (the kit's `scrim`, ON_SCRIM), so they read on any photo in any theme. This file holds the shared parts (the
// marker, the play button, a scrim chip), Poster, Photo Story and Event; -media-2.ts and -media-3.ts the rest.
import {
  textLinesAt,
  type Element,
  type ImageElement,
  type TextElement,
} from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  accentShape,
  bleedImage,
  faceClear,
  hairline,
  labelledFact,
  labelPx,
  muted,
  ON_SCRIM,
  onAccent,
  scrim,
  tagPill,
} from './slide-layout-kit';
import { bold, facts, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block, footBlock, intro } from './page-layouts-set-content';
import { largest } from './page-layouts-set-highlights';

/** A part moved to `y` (in the box's terms). */
export const at = <E extends Element>(k: Kit, el: E, y: number): E => ({
  ...el,
  y: Math.round(k.box.y + y),
});

/** Words set over a picture: near-white ink of their own (ON_SCRIM), so they read on the scrim in every theme. */
export const onPicture = <E extends Element>(el: E, opacity = 1): E => ({
  ...el,
  textColor: ON_SCRIM,
  ...(opacity < 1 ? { opacity } : { opacity: undefined }),
});

/** A picture frame, its empty face (No image yet, Select Image) held to the part `clear` leaves free of the words and
 *  marks laid over it; a frame with nothing over it keeps its own face. */
export function photo(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  clear?: readonly [number, number, number, number],
): ImageElement {
  const frame = k.image(x, y, w, h);
  return (clear ? faceClear(k, frame, ...clear) : frame) as ImageElement;
}

/** A marker on a picture: a numbered disc in the accent with a near-white ring, pointing at a part of the picture and
 *  keyed to a numbered list beside it (Captioned Photo). The author moves it onto the part it names. */
export function marker(k: Kit, cx: number, cy: number, d: number, n: string): Element {
  return accentShape(k, 'circle', cx - d / 2, cy - d / 2, d, d, {
    label: n,
    textBold: true,
    textSize: labelPx(k, d / k.u / 2),
    strokeColor: ON_SCRIM,
    strokeWidth: 'thick',
  });
}

/** A play button in the middle of a video's still: an accent disc `d` across holding a near-white triangle, turned to
 *  point right and set a little right of centre, as a play glyph is. */
export function playButton(k: Kit, cx: number, cy: number, d: number): Element[] {
  const t = d * 0.42;
  return [
    accentShape(k, 'circle', cx - d / 2, cy - d / 2, d, d, { strokeWidth: 'none' }),
    k.shape('triangle', cx - t / 2 + d * 0.05, cy - t / 2, t, t, {
      label: '',
      fillColor: ON_SCRIM,
      strokeColor: 'transparent',
      strokeWidth: 'none',
      rotation: 90,
    }),
  ];
}

/** Words on a scrim chip at (x, y) on a picture, as wide as their words at `units`. */
export function scrimChip(k: Kit, x: number, y: number, label: string, units = 2.6): Element[] {
  const { u } = k;
  const px = labelPx(k, units);
  const w = Math.ceil(label.length * px * 0.6 + u * 6);
  const h = u * units * 2.3;
  return [
    scrim(k, x, y, w, h, 'full'),
    onPicture(
      k.text(x, y, w, h, label, {
        ...bold(k, units),
        textAlignX: 'center',
        textAlignY: 'middle',
      }),
    ),
  ];
}

// ---------- Poster: one photo carries the page, read across a room.

export const POSTER = {
  kicker: 'Northmoor Park Trust',
  headline: 'Leave only footprints.',
  line: 'Nine tonnes of litter were left on Black Crag last summer. Take yours home.',
  site: 'northmoor.org.uk/care',
  tag: '#LoveNorthmoor',
};

/** The scrim's words from the foot of a column `w` wide up: the web address and tag, a faint rule, the line (unless
 *  `lineUnits` is 0), the headline as large as two lines of it allow (up to `max`) and the kicker. Returns them and
 *  where the kicker starts. */
function posterWords(k: Kit, x: number, w: number, bottom: number, max: number, lineUnits: number) {
  const { u } = k;
  const foot = onPicture(block(k, x, 0, w >= k.u * 70 ? w * 0.6 : w, POSTER.site, bold(k, 2.9)));
  const footY = bottom - foot.height;
  const tagged = w >= k.u * 70;
  const tag = onPicture(
    {
      ...block(k, x + w * 0.6, 0, w * 0.4, POSTER.tag, type(k, 2.9)),
      textAlignX: 'right' as const,
    },
    0.8,
  );
  const ruleY = footY - u * 3;
  const line = lineUnits
    ? [onPicture(block(k, x, 0, w * 0.92, POSTER.line, type(k, lineUnits)))]
    : [];
  const lineY = ruleY - u * 4 - (line[0]?.height ?? 0);
  const headAt = (units: number) => block(k, x, 0, w, POSTER.headline, bold(k, units));
  const units = largest(max, max * 0.5, (n) => {
    const el = headAt(n);
    return textLinesAt(el, el.textScale ?? 1, k.face) <= 2;
  });
  const head = headAt(units);
  const headY = (line.length ? lineY - u * 3 : ruleY - u * 4) - head.height;
  const kickY = headY - u * 6;
  return {
    els: [
      onPicture(at(k, kicker(k, x, 0, w, POSTER.kicker), kickY), 0.8),
      at(k, onPicture(head), headY),
      ...line.map((el) => at(k, el, lineY)),
      { ...hairline(k, x, ruleY, w), fillColor: ON_SCRIM, opacity: 0.35 },
      at(k, foot, footY),
      ...(tagged ? [at(k, tag, footY)] : []),
    ],
    top: kickY,
  };
}

/** Poster: the picture to every edge of the page, a dark scrim card across its foot (down the left on a landscape page)
 *  holding a kicker, the headline set huge, a line and the web address. */
export function posterPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u, bleed: b } = k;
  const shape = shapeOf(k);
  const pic = (clear: readonly [number, number, number, number]) =>
    faceClear(k, bleedImage(k, -b, -b, W + 2 * b, H + 2 * b), ...clear);
  // The scrim is a card inside the page's margins, not a band to its edges: the page's Tidy pulls anything that fits
  // inside the margins back in, and would pull a band to the edge up off the foot, leaving a strip of photo under it.
  const pad = u * 5;
  if (shape === 'wide') {
    const colW = W * 0.36;
    const words = posterWords(k, pad, colW, H - pad, 9, 3);
    const cardW = colW + 2 * pad;
    return [
      pic([cardW + u * 4, 0, W - cardW - u * 4, H]),
      scrim(k, 0, 0, cardW, H, 'md'),
      ...words.els,
    ];
  }
  const square = shape === 'square';
  const words = posterWords(k, pad, W - 2 * pad, H - pad, square ? 10 : 12.5, square ? 0 : 3.4);
  const top = words.top - pad;
  return [pic([0, 0, W, top - u * 2]), scrim(k, 0, top, W, H - top, 'md'), ...words.els];
}

// ---------- Photo Story: what happened, in photos, in order.

export const STORY = {
  header: ['Hebden Wool Co. · Made here', 'Four steps'] as const,
  title: 'From fleece to scarf in four weeks',
  lead: 'Every scarf starts on a farm two miles from our mill.',
  first: '1 · Shearing, in May',
  steps: [
    ['2', 'Carding', 'Combed into soft rope'],
    ['3', 'Spinning', 'On our 1904 spinning mule'],
    ['4', 'Knitting', 'By hand: six hours a scarf'],
  ] as const,
};

/** A step's number in a pill (the last one's in the accent: where the story ends) and its name in bold beside it, from
 *  (x, y) across `w`, then its line (unless `withLine` is false). Returns them and where they end. */
function stepCaption(
  k: Kit,
  x: number,
  y: number,
  w: number,
  i: number,
  units: number,
  withLine: boolean,
) {
  const { u } = k;
  const [n, name, line] = STORY.steps[i]!;
  const pillH = u * units * 1.9;
  const pill = tagPill(
    k,
    i === STORY.steps.length - 1 ? 'accent' : 'tint',
    x,
    y,
    pillH * 1.25,
    pillH,
    n,
    {
      textSize: labelPx(k, units * 0.9),
    },
  );
  const nx = x + pillH * 1.25 + u * 2;
  const nm = block(k, nx, 0, x + w - nx, name, bold(k, units));
  const nameY = y + Math.max(0, (pillH - nm.height) / 2);
  const els: Element[] = [pill, at(k, nm, nameY)];
  let end = Math.max(y + pillH, nameY + nm.height);
  if (withLine) {
    const l = muted(block(k, x, end + u * 1, w, line, type(k, units * 0.85)));
    els.push(l);
    end = below(k, l);
  }
  return { els, end };
}

/** The three later steps in a row from `y`, each a photo `ph` tall over its caption. Returns them and where they end. */
function stepsRow(
  k: Kit,
  x: number,
  y: number,
  w: number,
  ph: number,
  units: number,
  withLine: boolean,
) {
  const { u } = k;
  const gap = u * 4;
  const cw = (w - gap * 2) / 3;
  const els: Element[] = [];
  let end = y;
  STORY.steps.forEach((_, i) => {
    const cx = x + i * (cw + gap);
    els.push(photo(k, cx, y, cw, ph));
    const cap = stepCaption(k, cx, y + ph + u * 2.5, cw, i, units, withLine);
    els.push(...cap.els);
    end = Math.max(end, cap.end);
  });
  return { els, end };
}

/** The opening step: a photo with its number and name on a scrim chip at its foot. */
function firstStep(k: Kit, x: number, y: number, w: number, h: number): Element[] {
  const { u } = k;
  const chipY = y + h - u * 3 - u * 2.6 * 2.3;
  return [
    photo(k, x, y, w, h, [x, y, w, chipY - y]),
    ...scrimChip(k, x + u * 3, chipY, STORY.first),
  ];
}

/** Photo Story: a header line, the title and a lead, the opening step's photo large, and three more steps in a row,
 *  each numbered with its name and a line. */
export function photoStoryPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...STORY.header);
  if (shape === 'wide') {
    // The title, lead and opening photo down the left; the three steps down the right, a photo beside each.
    const colW = W * 0.5;
    const rx = colW + u * 7;
    const rw = W - rx;
    const head = intro(k, 0, u * 11, colW, STORY.title, 6.4, STORY.lead, 3);
    const fy = head.bottom + u * 5;
    const rowH = (H - u * 11) / 3;
    const phW = rw * 0.46;
    return [
      ...top,
      ...head.els,
      ...firstStep(k, 0, fy, colW, H - fy),
      ...STORY.steps.flatMap((_, i) => {
        const ry = u * 11 + i * rowH;
        const cap = stepCaption(k, phW + rx + u * 4, ry + u * 1, rw - phW - u * 4, i, 3.4, true);
        return [photo(k, rx, ry, phW, rowH - u * 4), ...cap.els];
      }),
    ];
  }
  const square = shape === 'square';
  const gap = u * 4;
  const ph = ((W - gap * 2) / 3) * (square ? 0.62 : 0.72);
  // The steps' row from the foot up, so the opening photo takes what is left.
  const units = square ? 3.4 : 3.8;
  const probe = stepsRow(k, 0, 0, W, ph, units, !square);
  const rowY = H - probe.end;
  const row = stepsRow(k, 0, rowY, W, ph, units, !square);
  const head = square
    ? { els: [block(k, 0, u * 11, W, STORY.title, bold(k, 6.4))], bottom: 0 }
    : intro(k, 0, u * 11, W, STORY.title, 8, STORY.lead, 3.6);
  const headEnd = square ? below(k, head.els[0] as TextElement) : head.bottom;
  const fy = headEnd + u * 5;
  return [...top, ...head.els, ...firstStep(k, 0, fy, W, rowY - u * 5 - fy), ...row.els];
}

// ---------- Event: an invitation to one event.

export const EVENT = {
  day: 'SAT',
  date: '21',
  month: 'JUNE',
  kicker: 'You’re invited',
  title: 'Midsummer Supper in the Garden',
  lead: 'Long tables under the apple trees, food from our own beds and music until dusk.',
  facts: [
    ['When', '6pm till late'],
    ['Where', 'The orchard'],
    ['Tickets', '£12 each'],
  ] as const,
  reply: 'Reply by 6 June: ashcombegarden.org/supper',
};

/** The date tile in the accent (day, date, month) at (x, y), `d` wide: the date set large in near white. */
function dateTile(k: Kit, x: number, y: number, d: number): Element[] {
  const h = d * 1.12;
  const small = { ...bold(k, d / k.u / 6.2), textAlignX: 'center' as const, letterSpacing: 0.1 };
  return [
    accentShape(k, 'square', x, y, d, h, { borderRadius: 'md', strokeWidth: 'none' }),
    onAccent(k.text(x, y + h * 0.08, d, h * 0.2, EVENT.day, { ...small, textAlignY: 'middle' })),
    onAccent(
      k.text(x, y + h * 0.25, d, h * 0.5, EVENT.date, {
        ...bold(k, d / k.u / 2.3),
        textAlignX: 'center',
        textAlignY: 'middle',
      }),
    ),
    onAccent(k.text(x, y + h * 0.72, d, h * 0.2, EVENT.month, { ...small, textAlignY: 'middle' })),
  ];
}

/** The tile beside the kicker and title, from (x, y) across `w`. Returns them and where they end. */
function eventHead(k: Kit, x: number, y: number, w: number, d: number, units: number) {
  const { u } = k;
  const tx = x + d + u * 4;
  const kick = kicker(k, tx, y, x + w - tx, EVENT.kicker);
  const title = block(k, tx, y + u * 5.5, x + w - tx, EVENT.title, bold(k, units));
  return {
    els: [...dateTile(k, x, y, d), kick, title],
    end: Math.max(y + d * 1.12, below(k, title)),
  };
}

/** Event: the picture across the top, a date tile in the accent beside the title, a lead, when, where and tickets as
 *  labelled facts and how to reply. */
export function eventPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  if (shape !== 'tall') {
    // The picture down the left; the invitation down the right, its facts stacked.
    const square = shape === 'square';
    const picW = W * (square ? 0.44 : 0.48);
    const rx = picW + u * 6;
    const rw = W - rx;
    const head = eventHead(k, rx, 0, rw, u * (square ? 15 : 16), square ? 5 : 5.6);
    const lead = muted(block(k, rx, head.end + u * 4, rw, EVENT.lead, type(k, square ? 3 : 3.2)));
    const reply = footBlock(k, rx, rw, EVENT.reply, bold(k, 2.8));
    // The facts from the foot up, over the reply.
    const pitch = u * 11.5;
    const factsTop = reply.y - k.box.y - u * 5 - pitch * EVENT.facts.length + u * 1;
    return [
      photo(k, 0, 0, picW, H),
      ...head.els,
      lead,
      hairline(k, rx, factsTop - u * 3.5, rw),
      ...EVENT.facts.flatMap(([label, value], i) =>
        labelledFact(k, rx, factsTop + i * pitch, rw, label, value),
      ),
      reply,
    ];
  }
  const roomy = H / u >= 140;
  const reply = footBlock(k, 0, W, EVENT.reply, bold(k, 3));
  const factsY = H - reply.height - u * 15;
  const lead = muted(block(k, 0, 0, W * 0.92, EVENT.lead, type(k, roomy ? 3.5 : 3.3)));
  const leadY = factsY - u * 9 - lead.height;
  // The head measured once to know its height, then set over the lead.
  const d = u * 18;
  const probe = eventHead(k, 0, 0, W, d, roomy ? 6.6 : 6);
  const headY = leadY - u * 4 - probe.end;
  const head = eventHead(k, 0, headY, W, d, roomy ? 6.6 : 6);
  return [
    photo(k, 0, 0, W, headY - u * 6),
    ...head.els,
    at(k, lead, leadY),
    ...facts(k, 0, factsY, W, EVENT.facts),
    reply,
  ];
}
