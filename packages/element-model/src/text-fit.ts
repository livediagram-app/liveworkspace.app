// A template's text sized to its words (each product's docs/specs/008-canvas/canvas-and-palette.md "Templates",
// "Text sized to its words"): a title, subtitle, caption or hint a template lays at the content's width is as wide as
// its words, so Zoom to Fit, the minimap and the selection outline frame the content, not empty width. Text that
// wraps keeps its width (the content's, at most). An estimate, with no DOM to measure (templates build in Workers
// too): Inter's advances (model-core text-advance), widened by a margin so a word never wraps early. One copy for
// every product: each product's templates run their output through fitTextWidths, and each product's edit operations
// grow a fitted text back out when an agent writes it longer words (growTextToLabel).
import { labelFontPx, readTextSize } from '@liveworkspace/model-core/label-font';
import { PADDING_PX, type Padding, type TextSize } from '@liveworkspace/model-core/basics';
import { BOLD_EM, textAdvanceEm } from '@liveworkspace/model-core/text-advance';
import { labelCssFont, labelWeight } from './label-weight';
import { LABEL_ESTIMATE_CHAR_EM, LABEL_LINE_HEIGHT, wrapLabel } from './svg-render-primitives';

// The estimate's margin: a share on top of the advances, and px beside them.
const TEXT_FIT_MARGIN = 1.1;
const TEXT_FIT_PAD = 8;
// The widest a text grows to hold an agent's longer words on one line; past it the words wrap.
export const TEXT_GROW_MAX = 1200;
// The faces the estimate holds for: the default (unset, the UI sans) and Inter, and the hand face (the 'caveat' id,
// drawn in Kalam since the fonts were made legible), each with how much wider than Inter's advances it sets: Kalam
// runs 4 to 14% wider (measured in the browser over the templates' hand-lettered lines), so its words wrapped and
// clipped in a box sized for Inter. A text in any other face keeps its box.
const FACE_WIDTH: Readonly<Record<string, number>> = { inter: 1, caveat: 1.15 };
const faceWidth = (font: string | undefined) => (font === undefined ? 1 : FACE_WIDTH[font]);

export type FitText = {
  type: string;
  id?: string;
  x: number;
  width: number;
  // Where the box sits down the page, read by growTextToLabel's room check (keepsToRoom) when it is given the room.
  y?: number;
  height?: number;
  label?: string;
  textSize?: TextSize;
  textScale?: number;
  textBold?: boolean;
  textItalic?: boolean;
  fontWeight?: number;
  font?: string;
  letterSpacing?: number;
  textCase?: 'upper' | 'lower';
  textAlignX?: 'left' | 'center' | 'right';
  textAlignY?: 'top' | 'middle' | 'bottom';
  rotation?: number;
  textArc?: number;
  richText?: unknown;
  sizing?: string;
  fillColor?: string;
  strokeColor?: string;
  padding?: Padding;
};

// Whether the estimate can size this text: plain words in a face it holds for, on a box that draws nothing of its own
// (no fill or border) and hugs nothing already (no `sizing`), flat, and turned only when centred (a centred box
// narrows about its centre, the point it turns about).
function fittable(el: FitText): boolean {
  if (el.type !== 'text' || !el.label?.trim()) return false;
  if (el.sizing !== undefined || el.richText !== undefined || el.textArc) return false;
  if (el.fillColor || el.strokeColor || faceWidth(el.font) === undefined) return false;
  return !el.rotation || (el.textAlignX ?? 'center') === 'center';
}

// The words as they show: in capitals or small letters when the text sets them so.
const shownLabel = (el: FitText) => {
  const label = el.label ?? '';
  return el.textCase === 'upper'
    ? label.toUpperCase()
    : el.textCase === 'lower'
      ? label.toLowerCase()
      : label;
};

/** The width a text's box needs for its words on one line each (its widest line, estimated generously, and the box's
 *  padding both sides), in canvas px. */
export function textWordsWidth(el: FitText): number {
  const px = labelFontPx(readTextSize(el.textSize)) * (el.textScale ?? 1);
  const bold = el.textBold === true || (el.fontWeight ?? 0) >= 600 ? BOLD_EM : 1;
  const tracking = el.letterSpacing ?? 0;
  const shown = shownLabel(el);
  // The wider of Inter's advances and the flat share a headless render wraps by (LABEL_ESTIMATE_CHAR_EM), so the
  // words sit on one line on the canvas, in an export and in an agent's preview alike.
  const lineEm = (line: string) => {
    const glyphs = [...line].length;
    return (
      Math.max(textAdvanceEm(line) * bold, glyphs * LABEL_ESTIMATE_CHAR_EM) + tracking * glyphs
    );
  };
  const widest =
    Math.max(...shown.split('\n').map((line) => lineEm(line) * px)) * faceWidth(el.font)!;
  return Math.ceil(widest * TEXT_FIT_MARGIN) + TEXT_FIT_PAD + 2 * PADDING_PX[el.padding ?? 'none'];
}

// The box at `width`, kept where its words sit: a left-aligned box keeps its left edge, a right-aligned one its
// right, a centred one its centre.
function atWidth<E extends FitText>(el: E, width: number): E {
  const align = el.textAlignX ?? 'center';
  const shift =
    align === 'left' ? 0 : align === 'right' ? el.width - width : (el.width - width) / 2;
  return { ...el, x: el.x + shift, width };
}

/** A text narrowed to its words when its box runs wider; anything else, and text that wraps, as it is. */
export function fitTextWidth<E extends FitText>(el: E): E {
  if (!fittable(el)) return el;
  const need = textWordsWidth(el);
  return need < el.width ? atWidth(el, need) : el;
}

/** Every text in a template's output narrowed to its words (fitTextWidth). */
export function fitTextWidths<E extends { type: string }>(elements: readonly E[]): E[] {
  return elements.map((el) => (el.type === 'text' ? (fitTextWidth(el as E & FitText) as E) : el));
}

// How much wider than its words a text may run and still read as sized to them (growTextToLabel): past it the box is
// a column (a layout's, or one dragged wider by hand) whose new words wrap inside it.
const TEXT_HUG_SLACK = 1.15;

/** A box on the canvas: an element's, or a page's content box. */
export type TextRoomBox = { id?: string; x: number; y: number; width: number; height: number };

// How far two boxes must share each way to touch (a hairline's shared edge does not).
const ROOM_EPS = 0.5;
const overlaps = (a: TextRoomBox, b: TextRoomBox) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > ROOM_EPS &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > ROOM_EPS;
const inside = (a: TextRoomBox, b: TextRoomBox) =>
  a.x >= b.x - ROOM_EPS &&
  a.y >= b.y - ROOM_EPS &&
  a.x + a.width <= b.x + b.width + ROOM_EPS &&
  a.y + a.height <= b.y + b.height + ROOM_EPS;
const isBox = (b: TextRoomBox) =>
  Number.isFinite(b.x) && Number.isFinite(b.y) && b.width > 0 && b.height > 0;

/** Whether `grown` keeps to the room `was` had among `around` (Work Tracker 1768): it runs into no box it was clear of
 *  and out of none it sat inside. A box `was` already overlapped (a panel it straddles) is no bar. */
export function keepsToRoom(
  was: TextRoomBox,
  grown: TextRoomBox,
  around: readonly TextRoomBox[],
): boolean {
  for (const box of around) {
    if (!isBox(box) || (was.id !== undefined && box.id === was.id)) continue;
    if (inside(was, box) ? !inside(grown, box) : overlaps(grown, box) && !overlaps(was, box))
      return false;
  }
  return true;
}

/** A text sized to its one line of words, widened to hold its new ones on one line too (up to TEXT_GROW_MAX), kept
 *  where its words sit; it never narrows. Anything else as it is: a text whose words already wrapped, a text in a box
 *  well wider than its words (a layout's column), whose new words wrap within it (Work Tracker 1733), and, given the
 *  boxes `around` it (every element, a page's content box), a text whose wider box would run into one it was clear of
 *  or out of one it sat inside (Work Tracker 1768): a column text whose words nearly fill it wraps there too. */
export function growTextToLabel<E extends FitText>(
  before: { type: string },
  el: E,
  around: readonly TextRoomBox[] = [],
): E {
  if (!fittable(el) || before.type !== 'text') return el;
  const was = before as FitText;
  const wasWords = textWordsWidth(was);
  if (wasWords > was.width || was.width > wasWords * TEXT_HUG_SLACK) return el;
  const need = Math.min(TEXT_GROW_MAX, textWordsWidth(el));
  if (need <= el.width) return el;
  const grown = atWidth(el, need);
  if (around.length && el.y !== undefined && el.height !== undefined) {
    const { id, y, height } = el;
    const wasBox = { id, x: was.x, y: was.y ?? y, width: was.width, height: was.height ?? height };
    if (!keepsToRoom(wasBox, { id, x: grown.x, y, width: grown.width, height }, around)) return el;
  }
  return grown;
}

// The smallest share of its own size a text shrinks to so new words fit its box (shrinkTextToBox): below it the words
// would read as small print, so they wrap past the box instead.
export const TEXT_SHRINK_FLOOR = 0.6;

/** What a text's lines are counted with where the canvas's measure is at hand (Work Tracker 1769): a run's advance in
 *  a CSS font (the editor's 2D canvas measure), the face each text is set in (its own, else its tab's; undefined is the
 *  UI sans), and whether that face has loaded (a width read before it loads is the fallback face's). */
export type TextFace = {
  measure: (text: string, font: string) => number;
  family: (el: FitText) => string | undefined;
  ready?: (font: string) => boolean;
};

// The pixel kept back from a measured line, so a rounding difference between the measure and the page never wraps a
// line the count kept whole (the lane titles' reserve).
export const TEXT_MEASURE_RESERVE_PX = 1;

/** How many lines a text's words wrap to across its box's width at `scale` of its size. Given a face, as the canvas
 *  and every export set them: measured in the face, size and weight the canvas paints (labelCssFont, labelWeight) and
 *  wrapped greedily across the room every export wraps in, the box less its padding. Otherwise (no face, or one not
 *  loaded) estimated as textWordsWidth estimates a line: generously, so the words never outgrow the count. */
export function textLinesAt(el: FitText, scale: number, face?: TextFace): number {
  const px = labelFontPx(readTextSize(el.textSize)) * scale;
  const pad = PADDING_PX[el.padding ?? 'none'];
  if (face) {
    const font = labelCssFont({
      weight: labelWeight(el),
      italic: el.textItalic,
      px,
      family: face.family(el),
    });
    if (face.ready?.(font) !== false) {
      const tracking = (el.letterSpacing ?? 0) * px;
      const measure = (s: string) => face.measure(s, font) + tracking * [...s].length;
      const room = Math.max(1, el.width - 2 * pad - TEXT_MEASURE_RESERVE_PX);
      return wrapLabel(shownLabel(el), room, measure, true).length;
    }
  }
  const bold = el.textBold === true || (el.fontWeight ?? 0) >= 600 ? BOLD_EM : 1;
  const room = Math.max(1, el.width - TEXT_FIT_PAD - 2 * pad);
  const faceScale = faceWidth(el.font) ?? 1;
  const wordEm = (w: string) =>
    Math.max(textAdvanceEm(w) * bold, [...w].length * LABEL_ESTIMATE_CHAR_EM) * faceScale;
  const space = wordEm(' ');
  let lines = 0;
  for (const paragraph of (el.label ?? '').split('\n')) {
    let used = 0;
    lines += 1;
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const w = wordEm(word) * px * TEXT_FIT_MARGIN;
      if (used > 0 && used + space * px + w > room) {
        lines += 1;
        used = w;
      } else used += (used > 0 ? space * px : 0) + w;
    }
  }
  return lines;
}

/**
 * A text in a fixed box (a layout's column heading, a card's line) given longer words: its type scaled down, in steps,
 * until the wrapped words fit the box's height, never below TEXT_SHRINK_FLOOR of its size, then rounded down to two
 * decimals so the scale set still fits (textScaleHundredths). A text whose words already fit, and anything the estimate can't
 * size, as it is.
 */
export function shrinkTextToBox<E extends FitText & { height: number }>(el: E): E {
  if (!fittable(el)) return el;
  const start = el.textScale ?? 1;
  const base = labelFontPx(readTextSize(el.textSize));
  const fits = (scale: number) =>
    textLinesAt(el, scale) * base * scale * LABEL_LINE_HEIGHT <= el.height + 1;
  if (fits(start)) return el;
  let scale = start;
  while (scale > start * TEXT_SHRINK_FLOOR + 1e-6 && !fits(scale))
    scale = Math.max(start * TEXT_SHRINK_FLOOR, scale * 0.92);
  return { ...el, textScale: textScaleHundredths(scale, fits(scale)) };
}

// A shrunk scale kept to two decimals (Work Tracker 1771). One whose words fit is rounded down, never up: rounding up
// could land back above the size that fits (0.956 fits, 0.96 wraps). One at the floor whose words fit at no size it
// allows is rounded up, so it never drops below the floor. The 1e-9 keeps a scale already at a hundredth (0.96, whose
// product is 95.99999...) where it is.
export const textScaleHundredths = (scale: number, fits: boolean): number =>
  fits ? Math.floor(scale * 100 + 1e-9) / 100 : Math.ceil(scale * 100 - 1e-9) / 100;

// Whether a word is a figure (`5,500,000,000`, `£14.2m`, `98%`): a digit in it and no run of three letters. The canvas
// would break one between its characters, so it shrinks to fit across its column whatever its length.
const isFigureWord = (w: string) => /\d/.test(w) && !/\p{L}{3,}/u.test(w);

/**
 * A text in a column given words that no longer fit it (a layout's figure, label or note typed over, Work Tracker
 * 1733): its type scaled down until its widest word fits the box's width, so a long figure (`1,284,000`) is never cut
 * between its characters, then until its wrapped words fit the box's height (shrinkTextToBox). The width step stops at
 * TEXT_SHRINK_FLOOR of its size for words; for a figure it does not stop (Work Tracker 1742): a figure on a broken line
 * misreads, so `5,500,000,000` is set as small as its column needs. A text whose words fit, and anything the estimate
 * can't size, as it is.
 */
export function shrinkTextToColumn<E extends FitText & { height: number }>(el: E): E {
  if (!fittable(el)) return el;
  const start = el.textScale ?? 1;
  const words = (el.label ?? '').split(/\s+/).filter(Boolean);
  const widths = words.map((w) => textWordsWidth({ ...el, label: w }));
  const widest = Math.max(0, ...widths);
  if (widest <= el.width) return shrinkTextToBox(el);
  const word = words[widths.indexOf(widest)]!;
  const floor = isFigureWord(word) ? 0.01 : TEXT_SHRINK_FLOOR;
  const wideAt = (scale: number) => textWordsWidth({ ...el, label: word, textScale: scale });
  // The width the estimate gives is not quite in proportion to the size (its padding is not), so the first guess is
  // stepped down until the word fits across.
  let scale = Math.max(start * floor, Math.floor(start * (el.width / widest) * 100) / 100);
  while (scale > start * floor && wideAt(scale) > el.width)
    scale = Math.max(start * floor, Math.floor(scale * 98) / 100);
  return shrinkTextToBox({ ...el, textScale: scale });
}

/** The boxes among `elements` a text keeps to its room among (growTextToLabel): every element with a box of its own
 *  (an arrow has none). */
export function roomBoxesOf(elements: readonly object[]): TextRoomBox[] {
  const out: TextRoomBox[] = [];
  for (const el of elements) {
    const { id, x, y, width, height } = el as Partial<TextRoomBox>;
    const boxed = [x, y, width, height].every((n) => typeof n === 'number');
    if (boxed) out.push({ id, x: x!, y: y!, width: width!, height: height! });
  }
  return out;
}

/**
 * A text in a column given words that wrap past its box (Work Tracker 1768, after the browser check): its box made
 * taller first, as far as its free room allows (keepsToRoom's rule: never into an element it was clear of, never out
 * of one it sat inside), so a long value name typed into a layout's row takes the room under it rather than shrinking
 * to small print. A top-aligned text grows down, a bottom-aligned one up; a middle-aligned one, anything the estimate
 * can't size, and words that already fit stay as they are. shrinkTextToColumn then shrinks only what the taller box
 * still can't hold. Lines are counted with the canvas's measure where one is given (textLinesAt).
 */
export function growTextToRoom<E extends FitText & { y: number; height: number }>(
  el: E,
  around: readonly TextRoomBox[],
  face?: TextFace,
): E {
  const align = el.textAlignY;
  if (!fittable(el) || (align !== 'top' && align !== 'bottom')) return el;
  const scale = el.textScale ?? 1;
  const lineH = labelFontPx(readTextSize(el.textSize)) * scale * LABEL_LINE_HEIGHT;
  const need = Math.ceil(
    textLinesAt(el, scale, face) * lineH + 2 * PADDING_PX[el.padding ?? 'none'],
  );
  if (need <= el.height + 1) return el;
  const down = align === 'top';
  const top = el.y;
  const bottom = el.y + el.height;
  // How far the box may run: to the nearest box beside it in that direction it was clear of, or to the edge of one it
  // sat inside.
  let limit = down ? Infinity : -Infinity;
  for (const box of around) {
    if (!isBox(box) || (el.id !== undefined && box.id === el.id)) continue;
    const self = { x: el.x, y: el.y, width: el.width, height: el.height };
    const across = Math.min(el.x + el.width, box.x + box.width) - Math.max(el.x, box.x) > ROOM_EPS;
    if (inside(self, box)) {
      limit = down ? Math.min(limit, box.y + box.height) : Math.max(limit, box.y);
    } else if (across && !overlaps(self, box)) {
      if (down && box.y >= bottom - ROOM_EPS) limit = Math.min(limit, box.y);
      if (!down && box.y + box.height <= top + ROOM_EPS)
        limit = Math.max(limit, box.y + box.height);
    }
  }
  const room = down ? limit - top : bottom - limit;
  const height = Math.min(need, room);
  if (!(height > el.height)) return el;
  return { ...el, height, ...(down ? {} : { y: bottom - height }) };
}

/**
 * A text in a column given new words (a layout's text typed over, Work Tracker 1733, 1768, 1742): its box taller first
 * as far as its free room allows (growTextToRoom), then its type shrunk for what that box still can't hold
 * (shrinkTextToColumn), then its box drawn back to the lines its words take at the size they ended at: a figure that
 * shrank to fit across its column hugs its one line, with no box left where its broken lines would have gone; a box
 * that only grew goes back no shorter than it was. A bottom-aligned text keeps its foot, a middle-aligned one its
 * middle. Lines are counted with the canvas's measure where one is given.
 */
export function fitTextToColumn<E extends FitText & { y: number; height: number }>(
  el: E,
  around: readonly TextRoomBox[],
  face?: TextFace,
): E {
  const grown = growTextToRoom(el, around, face);
  const fitted = shrinkTextToColumn(grown);
  const shrank = (fitted.textScale ?? 1) < (el.textScale ?? 1);
  if (!fittable(fitted) || (!shrank && !(fitted.height > el.height))) return fitted;
  const scale = fitted.textScale ?? 1;
  const lineH = labelFontPx(readTextSize(fitted.textSize)) * scale * LABEL_LINE_HEIGHT;
  const need = Math.ceil(
    textLinesAt(fitted, scale, face) * lineH + 2 * PADDING_PX[fitted.padding ?? 'none'],
  );
  // Shrunk type hugs its lines; a box that only grew goes back no shorter than it was.
  const height = Math.min(fitted.height, shrank ? need : Math.max(el.height, need));
  if (height === fitted.height) return fitted;
  const align = fitted.textAlignY;
  const drop = fitted.height - height;
  const y =
    align === 'bottom' ? fitted.y + drop : align === 'middle' ? fitted.y + drop / 2 : fitted.y;
  return { ...fitted, height, y };
}
