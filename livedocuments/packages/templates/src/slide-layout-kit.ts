// The slide layouts' shared parts (docs/specs/007-editor/pages-mode.md "Slide layouts"):
// type sized for reading across a room, bullet points, cards, numbered
// discs and icon discs. A slide's content box is landscape, so its height is 100 units (a unit
// is its short side over 100) and its width 133 (4:3) to 178 (16:9): every builder lays out in
// those terms, so both shapes fit.
import {
  createPinnedArrow,
  LABEL_FONT_PX,
  LABEL_LINE_HEIGHT,
  type Anchor,
  type Element,
  type ShapeElement,
  type TextElement,
  textWordsWidth,
} from '@livedocuments/document';
import type { Kit } from './page-layout-kit';

// Body type on a slide: large text scaled so its glyphs stand this many units tall.
const BODY_UNITS = 4.6;

/** Slide type: large text scaled so its glyphs stand `units` of the box tall, shared with the
 *  slide deck template. */
export function slideType(k: Kit, units = BODY_UNITS): { textSize: 'lg'; textScale: number } {
  return {
    textSize: 'lg',
    textScale: Math.round(((k.u * units) / LABEL_FONT_PX.lg) * 100) / 100,
  };
}

/** A small line over a title, naming what the slide is (an eyebrow). */
export function eyebrow(k: Kit, x: number, y: number, w: number, label: string): Element {
  return k.text(x, y, w, k.u * 6, label, {
    ...slideType(k, 3.2),
    textBold: true,
    textAlignY: 'bottom',
  });
}

/** Bullet points down a column: a dot beside each line, sharing the height they are given. */
export function bullets(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  lines: readonly string[],
  units = BODY_UNITS,
): Element[] {
  const { u } = k;
  const rowH = Math.min(h / lines.length, u * 14);
  const dot = u * 2.2;
  return lines.flatMap((line, i) => {
    const top = y + i * rowH;
    return [
      k.shape('circle', x, top + (rowH - dot) / 2, dot, dot, { label: '' }),
      k.text(x + dot + u * 3, top, w - dot - u * 3, rowH, line, {
        ...slideType(k, units),
        textAlignY: 'middle',
      }),
    ];
  });
}

/** A card: a rounded filled box, nothing on it yet (what goes on it is placed over it). */
export function card(k: Kit, x: number, y: number, w: number, h: number): Element {
  return k.shape('square', x, y, w, h, { label: '', borderRadius: 'lg' });
}

/** Words set over a shape, centred both ways: a shape's own label takes no slide-sized type
 *  (textScale is a text element's), so a slide sets its words as text over the shape. */
export function over(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  units: number,
  bold = true,
): Element {
  return k.text(x, y, w, h, label, {
    ...slideType(k, units),
    textBold: bold,
    textAlignX: 'center',
    textAlignY: 'middle',
  });
}

/** A numbered disc: a circle with its number set over it, bold, about half its height. */
export function numberDisc(k: Kit, x: number, y: number, d: number, n: string): Element[] {
  return [
    k.shape('circle', x, y, d, d, { label: '' }),
    over(k, x, y, d, d, n, Math.max(3, d / k.u / 2.4)),
  ];
}

/** A disc with an icon set in it, the icon half its size. */
export function iconDisc(k: Kit, x: number, y: number, d: number, iconId: string): Element[] {
  const icon = d * 0.5;
  return [
    k.shape('circle', x, y, d, d, { label: '' }),
    k.shape('icon', x + (d - icon) / 2, y + (d - icon) / 2, icon, icon, { iconId }),
  ];
}

/** A slide's title at the top: a headline sized to its box, and how far down the rest starts. */
export function slideHeading(
  k: Kit,
  label: string,
  lead?: string,
): { els: Element[]; top: number } {
  const { u } = k;
  const h = u * 11;
  const els: Element[] = [k.title(0, 0, k.box.width * 0.86, h, label)];
  if (!lead) return { els, top: h + u * 7 };
  els.push(k.text(0, h + u * 1.5, k.box.width * 0.86, u * 8, lead, slideType(k, 4)));
  return { els, top: h + u * 14 };
}

/** Evenly split `total` into `n` parts with `gap` between them: each part's start and size. */
export function columns(total: number, n: number, gap: number): { at: number; size: number }[] {
  const size = (total - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => ({ at: i * (size + gap), size }));
}

/** A picture set to the page's edges on the sides it touches (`x`, `y`, `w`, `h` may reach past
 *  the box by its bleed), square-cornered so it meets the page's own edge cleanly. */
export function bleedImage(k: Kit, x: number, y: number, w: number, h: number): Element {
  return { ...k.image(x, y, w, h), borderRadius: 'none' };
}

/** A frame whose empty face (No image yet and its Select Image button) sits in the part `x`, `y`, `w`, `h` of it, laid
 *  out like the frame itself: the part the layout leaves clear of the words, captions or markers it lays over the frame
 *  (docs/specs/009-elements/images.md "Placeholder rendering"), so nothing on top hides the button. */
export function faceClear(
  k: Kit,
  frame: Element,
  x: number,
  y: number,
  w: number,
  h: number,
): Element {
  if (frame.type !== 'image') return frame;
  const share = (n: number, of: number) =>
    Math.round(Math.min(1, Math.max(0, n / of)) * 10000) / 10000;
  const left = share(x + k.box.x - frame.x, frame.width);
  const top = share(y + k.box.y - frame.y, frame.height);
  const right = share(x + w + k.box.x - frame.x, frame.width);
  const bottom = share(y + h + k.box.y - frame.y, frame.height);
  return {
    ...frame,
    emptyFaceArea: { x: left, y: top, width: right - left, height: bottom - top },
  };
}

/** A filled panel set to the page's edges: the theme's fill, square-cornered, no outline (an edge
 *  drawn down the slide would read as a stray line), nothing on it. */
export function bleedPanel(k: Kit, x: number, y: number, w: number, h: number): Element {
  return k.shape('square', x, y, w, h, {
    label: '',
    borderRadius: 'none',
    strokeColor: 'transparent',
  });
}

// ---------- The Intro layouts' parts (Work Tracker 1728): a second, quieter ink, hairlines, labelled facts and the
// accent carried by a shape, all from the theme, so a theme change or a dark page re-inks them.

/** How strongly secondary words are drawn: the theme's own ink at this opacity reads as a quieter grey in every theme,
 *  where a grey of the layout's own would not follow the theme. The least that holds a coloured ink (Cream's brown,
 *  Olive's green) to the 4.5:1 text floor on white paper, on a dark page and on the Soft tint alike. */
export const MUTED_INK = 0.82;
// A hairline: a filled sliver of a neutral slate this strong, this many units thick. A mid grey part see-through reads
// as a faint line on a light page and on a dark one alike, in every theme, where the theme's own ink or fill would
// vanish on one half (the Default scheme binds no preset, so an inked one draws as the pale plain fill).
export const HAIRLINE_FILL = '#94a3b8';
const HAIRLINE_OPACITY = 0.55;
const HAIRLINE_UNITS = 0.18;
// The exact label sizes a shape stores (model-core's TEXT_PX_MIN and TEXT_PX_MAX).
const LABEL_PX_MIN = 6;
const LABEL_PX_MAX = 48;

/** An element drawn in the quieter ink (MUTED_INK). */
export function muted<E extends Element>(el: E): E {
  return { ...el, opacity: MUTED_INK };
}

/** A full-width hairline doing a job (under a header line, over a row of facts): never a short stray bar. */
export function hairline(k: Kit, x: number, y: number, w: number): Element {
  return k.shape('square', x, y, w, Math.max(1, k.u * HAIRLINE_UNITS), {
    label: '',
    fillColor: HAIRLINE_FILL,
    strokeColor: 'transparent',
    // No border: a border's width is drawn inside the box, and would leave a sliver this thin no fill at all.
    strokeWidth: 'none',
    opacity: HAIRLINE_OPACITY,
  });
}

/** A header line: who and what on the left, a second fact on the right, in the quieter ink, over a hairline. */
export function headerLine(k: Kit, left: string, right: string): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  return [
    muted(eyebrow(k, 0, 0, W * 0.64, left)),
    muted({ ...eyebrow(k, W * 0.66, 0, W * 0.34, right), textAlignX: 'right' as const }),
    hairline(k, 0, u * 8, W),
  ];
}

/** A labelled fact: a small label in the quieter ink over its value in bold (Presented by / Maya Okafor). */
export function labelledFact(
  k: Kit,
  x: number,
  y: number,
  w: number,
  label: string,
  value: string,
): Element[] {
  const { u } = k;
  return [
    muted(k.text(x, y, w, u * 5, label, slideType(k, 2.9))),
    k.text(x, y + u * 5.5, w, u * 6, value, { ...slideType(k, 3.6), textBold: true }),
  ];
}

/** A shape label's size for slide type `units` tall: an exact px (a shape's label takes no textScale), held to the
 *  largest exact size a label stores. */
export function labelPx(k: Kit, units: number): number {
  return Math.min(LABEL_PX_MAX, Math.max(LABEL_PX_MIN, Math.round(k.u * units)));
}

// A quote mark in an accent disc (Work Tracker 1742): set this share of the disc across, and placed so the glyph's
// middle, which sits this share of its size below the top of its line, lands on the disc's middle. A shape's own label
// stops at 48 px and centres the whole line, which leaves the mark small and high; the mark is a text of its own.
const QUOTE_MARK_FILL = 0.95;
const QUOTE_MARK_MIDDLE = 0.4;

/** A quote mark filling an accent disc `d` across: the disc, and over it the mark in near white, centred by eye. */
export function quoteMarkDisc(k: Kit, x: number, y: number, d: number): Element[] {
  const px = d * QUOTE_MARK_FILL;
  const top = y + d / 2 - px * QUOTE_MARK_MIDDLE;
  return [
    accentShape(k, 'circle', x, y, d, d, { strokeWidth: 'none' }),
    onAccent(
      k.text(x, top, d, Math.ceil(px * LABEL_LINE_HEIGHT), '“', {
        textSize: 'lg',
        textScale: Math.round((px / LABEL_FONT_PX.lg) * 100) / 100,
        textBold: true,
        textAlignX: 'center',
        textAlignY: 'top',
      }),
    ),
  ];
}

/** A shape in the theme's accent, solid (the Bold colour preset), its words if any in the preset's own ink. */
export function accentShape(
  k: Kit,
  kind: 'square' | 'circle',
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Partial<ShapeElement> = {},
): ShapeElement {
  return k.shape(kind, x, y, w, h, {
    label: '',
    colorPreset: 'bold',
    strokeColor: undefined,
    ...extra,
  });
}

// ---------- Display type and the explaining parts (Work Tracker 1728, 1730): shared by the Intro and Content slides.

// A slide narrower than this many units (a 4:3 one) sets its display type a step smaller.
const NARROW_UNITS = 150;

/** Whether the slide is a narrow (4:3) one, which sets its display type a step smaller. */
export function narrowSlide(k: Kit): boolean {
  return k.box.width / k.u < NARROW_UNITS;
}

/** Display type `wide` units tall on a 16:9 slide, `narrow` on a 4:3 one, bold. */
export function display(k: Kit, wide: number, narrow: number) {
  return { ...slideType(k, narrowSlide(k) ? narrow : wide), textBold: true };
}

/** A title set over lines at display size, held to the top of its box, so longer words wrap and then shrink to fit
 *  rather than spilling (a headline fitted to one line would shrink a two-line title to a whisper). */
export function displayTitle(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  wide: number,
  narrow: number,
): Element {
  return k.text(x, y, w, h, label, { ...display(k, wide, narrow), textAlignY: 'top' });
}

/** The lead under a title: the quieter ink, a size a room reads. */
export function lead(k: Kit, x: number, y: number, w: number, h: number, label: string): Element {
  return muted(k.text(x, y, w, h, label, slideType(k, 4.2)));
}

/** A small label in bold capitals and the quieter ink, naming what the words under it are (The evidence). */
export function smallLabel(k: Kit, x: number, y: number, w: number, label: string): Element {
  return muted(k.text(x, y, w, k.u * 5, label, { ...slideType(k, 2.9), textBold: true }));
}

/** An accent dot: a small solid disc in the theme's accent, set level with the line after it (`lineY`, `lineH`), so
 *  that line reads as a point and fills as one of the layout's bullets. */
export function accentDot(k: Kit, x: number, lineY: number, lineH: number): Element {
  const d = k.u * 2.2;
  return accentShape(k, 'circle', x, lineY + (lineH - d) / 2, d, d, { strokeWidth: 'none' });
}

/** A numbered disc in the accent: a solid circle with its number in the preset's own ink, a marker or a step. */
export function accentNumber(k: Kit, x: number, y: number, d: number, n: string): Element {
  return accentShape(k, 'circle', x, y, d, d, {
    label: n,
    textBold: true,
    textSize: labelPx(k, d / k.u / 2.2),
  });
}

// ---------- The Agenda layouts' parts (Work Tracker 1729).

/** How a tag pill is drawn: solid in the theme's accent (Bold), tinted (Soft), or outlined by a hairline. */
export type TagTone = 'accent' | 'tint' | 'outline';

/** A tag: a pill with its word set in it, bold at a label size, in the theme's accent, tint or a hairline outline (a
 *  meeting item's Decide, a week's label, a time block's minutes), so the tone says how much it matters. */
export function tagPill(
  k: Kit,
  tone: TagTone,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  extra: Partial<ShapeElement> = {},
): ShapeElement {
  const words: Partial<ShapeElement> = {
    label,
    borderRadius: 'full',
    textBold: true,
    textSize: labelPx(k, 2.7),
  };
  if (tone === 'accent') return accentShape(k, 'square', x, y, w, h, { ...words, ...extra });
  if (tone === 'tint') {
    return k.shape('square', x, y, w, h, {
      ...words,
      colorPreset: 'soft',
      // The preset's own thin border: on a dark page the tint is close to the page, and the border keeps its edge.
      strokeColor: undefined,
      ...extra,
    });
  }
  return outlined(k, 'square', x, y, w, h, { ...words, ...extra });
}

/** A shape drawn as an outline only: no fill, a thin border in the hairline's slate, so it reads on a light page and a
 *  dark one alike (an open check's circle, a decision's outcome card, a cycle's ring). */
export function outlined(
  k: Kit,
  kind: 'square' | 'circle' | 'diamond',
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Partial<ShapeElement> = {},
): ShapeElement {
  return k.shape(kind, x, y, w, h, {
    label: '',
    fillColor: 'transparent',
    strokeColor: HAIRLINE_FILL,
    strokeWidth: 'thin',
    ...extra,
  });
}

// ---------- The Steps layouts' parts (Work Tracker 1734).

/** Near white: a line icon's ink over the solid accent, which a theme keeps just dark enough for white words on both
 *  halves (4.5:1, no more on a dark one), so this is white but for a hair: white itself is a colour a theme paints, and
 *  a dark view would re-ink it. */
export const ON_ACCENT = '#fffffe';

/** A tick in an accent disc: a solid circle and a bold check in near white (ON_ACCENT) over it, `size` of the disc. */
export function accentTick(k: Kit, x: number, y: number, d: number, size = 0.6): Element[] {
  const tick = d * size;
  return [
    accentShape(k, 'circle', x, y, d, d),
    // A line icon is drawn in its stroke colour.
    k.shape('icon', x + (d - tick) / 2, y + (d - tick) / 2, tick, tick, {
      iconId: 'check',
      strokeColor: ON_ACCENT,
      iconWeight: 'bold',
    }),
  ];
}

// ---------- The Time layouts' parts (Work Tracker 1735): an upright hairline, today's marker and a milestone diamond.

/** An upright hairline doing a job (a quarter's or a week's start, a rail): the hairline's slate, `h` tall. */
export function uprightHairline(k: Kit, x: number, y: number, h: number): Element {
  return k.shape('square', x, y, Math.max(1, k.u * HAIRLINE_UNITS), h, {
    label: '',
    fillColor: HAIRLINE_FILL,
    strokeColor: 'transparent',
    strokeWidth: 'none',
    opacity: HAIRLINE_OPACITY,
  });
}

// Today's marker (and We Are Here) is drawn in the neutral Slate preset: a mid grey that reads on a light page and a
// dark one alike in every theme, with white words on it, so it never competes with the accent the plan's work carries.
const MARKER_PRESET = 'slate';
const MARKER_UNITS = 0.5;

/** Today's line: an upright sliver in the slate marker preset, centred on `x`. */
export function markerLine(k: Kit, x: number, y: number, h: number): ShapeElement {
  const w = Math.max(2, k.u * MARKER_UNITS);
  return k.shape('square', x - w / 2, y, w, h, {
    label: '',
    colorPreset: MARKER_PRESET,
    strokeColor: undefined,
    strokeWidth: 'none',
  });
}

/** Today's pill (Today, We Are Here): the slate marker preset, its words bold at a label size, centred on `cx`. */
export function markerPill(
  k: Kit,
  cx: number,
  y: number,
  w: number,
  h: number,
  label: string,
): ShapeElement {
  return k.shape('square', cx - w / 2, y, w, h, {
    label,
    colorPreset: MARKER_PRESET,
    strokeColor: undefined,
    strokeWidth: 'none',
    borderRadius: 'full',
    textBold: true,
    textSize: labelPx(k, 2.4),
  });
}

/** How a milestone diamond is drawn: solid in the accent (the big date), slate (a gate passed) or outlined (to come). */
export type MilestoneTone = 'accent' | 'slate' | 'outline';

/** A milestone: a diamond `d` across centred on `cx`, `cy`, in the accent, the slate or a hairline outline. */
export function milestoneDiamond(
  k: Kit,
  cx: number,
  cy: number,
  d: number,
  tone: MilestoneTone,
): ShapeElement {
  const x = cx - d / 2;
  const y = cy - d / 2;
  if (tone === 'outline') return outlined(k, 'diamond', x, y, d, d, { strokeWidth: 'medium' });
  return k.shape('diamond', x, y, d, d, {
    label: '',
    colorPreset: tone === 'accent' ? 'bold' : MARKER_PRESET,
    strokeColor: undefined,
    strokeWidth: 'none',
  });
}

// ---------- The Design layouts' parts (Work Tracker 1736): words over the solid accent, a tinted shape and a link.

/** Words set over the solid accent (a quadrant, a roof, a result tile): drawn in near white (ON_ACCENT), which the
 *  accent keeps dark enough for on both halves, where the theme's ink would be re-inked on a dark one. At full strength
 *  whatever the words were drawn at: a dark half's accent leaves no room for a quieter ink, so size and weight carry
 *  what is secondary. */
export function onAccent<E extends Element>(el: E): E {
  const { opacity: _quiet, ...solid } = el;
  return { ...solid, textColor: ON_ACCENT } as unknown as E;
}

/** A shape in the theme's Soft preset: its tint and its own thin border, so its edge holds on a dark page too (a
 *  circle of a Venn, a scale's track). */
export function tinted(
  k: Kit,
  kind: 'square' | 'circle',
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Partial<ShapeElement> = {},
): ShapeElement {
  return k.shape(kind, x, y, w, h, {
    label: '',
    colorPreset: 'soft',
    strokeColor: undefined,
    ...extra,
  });
}

/** A link: the canvas's own line pinned from one shape's anchor to another's, no heads (a spoke, a reporting line), in
 *  the hairline's slate so it reads on a light page and a dark one; angled when it turns corners. Moving either shape
 *  keeps it joined. */
export function link(
  from: ShapeElement,
  fromAnchor: Anchor,
  to: ShapeElement,
  toAnchor: Anchor,
  angled = false,
): Element {
  return {
    ...createPinnedArrow(from.id, fromAnchor, to.id, toAnchor),
    strokeColor: HAIRLINE_FILL,
    arrowEnds: 'none',
    ...(angled ? { arrowStyle: 'angled' as const } : {}),
  };
}

// ---------- The poster parts (Work Tracker 1765): display type past the slides' own, and the accent as a field.

/** Poster type: display sizes for a slide whose type is the picture, each `[16:9, 4:3]` units tall, bold. A headline
 *  that is the whole page, a figure that is the picture (capped so one line of it fits its column, `posterFigure`), a
 *  name set colossal, and the smaller steps that sit beside them. */
export const POSTER_TYPE = {
  headline: [22, 17],
  figure: [40, 30],
  day: [44, 34],
  name: [27, 20],
  title: [12, 8.5],
  event: [14, 11],
  month: [12, 10],
  quote: [13, 10],
  mark: [68, 50],
  post: [10, 10],
  statement: [6.4, 5],
} as const;

export type PosterSize = keyof typeof POSTER_TYPE;

/** Poster type of `size`, bold, a step smaller on a 4:3 slide. */
export function posterType(k: Kit, size: PosterSize) {
  const [wide, narrow] = POSTER_TYPE[size];
  return display(k, wide, narrow);
}

/** The height of `lines` lines of poster type `size`, at the canvas's line spacing. */
export function posterLines(k: Kit, size: PosterSize, lines: number): number {
  const [wide, narrow] = POSTER_TYPE[size];
  return k.u * (narrowSlide(k) ? narrow : wide) * LABEL_LINE_HEIGHT * lines;
}

// How much wider than its words a poster figure's box is: wider than the canvas's hug (a box within 1.15 of its words
// grows with typing, text-fit.ts), so it stays a column and a longer figure written in shrinks rather than widening.
const FIGURE_ROOM = 1.2;

/** A figure or a name set as poster type, as large as `size` but never larger than one line of it fits `w` with room
 *  to spare (FIGURE_ROOM, measured as the canvas measures its words; a figure the canvas would break between its
 *  characters rather than wrap), its box one line tall, so a longer one written in shrinks rather than wrapping. */
export function posterFigure(
  k: Kit,
  x: number,
  y: number,
  w: number,
  label: string,
  size: PosterSize,
  extra: Partial<TextElement> = {},
): TextElement {
  const type = posterType(k, size);
  const words = textWordsWidth({ ...type, label, textAlignY: 'top' } as TextElement);
  const room = w / FIGURE_ROOM;
  const textScale =
    words > room ? Math.floor(type.textScale * (room / words) * 100) / 100 : type.textScale;
  return k.text(x, y, w, Math.ceil(LABEL_FONT_PX.lg * textScale * LABEL_LINE_HEIGHT), label, {
    ...type,
    textScale,
    textAlignY: 'top',
    ...extra,
  });
}

/** An accent field: a panel in the theme's accent, solid (Bold), square-cornered and borderless, set to the page's
 *  edges on the sides it touches (`x`, `y`, `w`, `h` may reach past the box by its bleed). It carries the accent where
 *  a photo layout carries a picture; its words are near white (`onAccent`). */
export function accentField(k: Kit, x: number, y: number, w: number, h: number): ShapeElement {
  return accentShape(k, 'square', x, y, w, h, { borderRadius: 'none', strokeWidth: 'none' });
}

// A rule over the solid accent: near white this strong, a faint line on every theme's accent.
const ON_ACCENT_RULE_OPACITY = 0.45;

/** A rule over the solid accent: a hairline in near white, part see-through, doing a job (over who said it). */
export function onAccentRule(k: Kit, x: number, y: number, w: number): Element {
  return k.shape('square', x, y, w, Math.max(1, k.u * HAIRLINE_UNITS), {
    label: '',
    fillColor: ON_ACCENT,
    strokeColor: 'transparent',
    strokeWidth: 'none',
    opacity: ON_ACCENT_RULE_OPACITY,
  });
}

// ---------- Words over a picture (Work Tracker 1732, shared by the Media slides and the Media infographics, 1743).

// The scrim under words set over a picture, and their ink: near white, not white, since a view re-inks a colour equal
// to one its theme painted (a theme's white paper) into the dark half, which would sink the words into the scrim.
const SCRIM = '#0b1220';
const SCRIM_OPACITY = 0.72;
export const ON_SCRIM = '#fbfcfd';

/** A dark scrim: a shape of its own colour, part see-through, nothing on it (the words are set over it). */
export function scrim(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  borderRadius: ShapeElement['borderRadius'],
): Element {
  return k.shape('square', x, y, w, h, {
    label: '',
    fillColor: SCRIM,
    strokeColor: 'transparent',
    strokeWidth: 'none',
    opacity: SCRIM_OPACITY,
    borderRadius,
  });
}
