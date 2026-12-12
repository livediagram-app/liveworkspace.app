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
import { LABEL_ESTIMATE_CHAR_EM, LABEL_LINE_HEIGHT } from './svg-render-primitives';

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
  x: number;
  width: number;
  label?: string;
  textSize?: TextSize;
  textScale?: number;
  textBold?: boolean;
  fontWeight?: number;
  font?: string;
  letterSpacing?: number;
  textCase?: 'upper' | 'lower';
  textAlignX?: 'left' | 'center' | 'right';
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

/** The width a text's box needs for its words on one line each (its widest line, estimated generously, and the box's
 *  padding both sides), in canvas px. */
export function textWordsWidth(el: FitText): number {
  const px = labelFontPx(readTextSize(el.textSize)) * (el.textScale ?? 1);
  const bold = el.textBold === true || (el.fontWeight ?? 0) >= 600 ? BOLD_EM : 1;
  const tracking = el.letterSpacing ?? 0;
  const label = el.label ?? '';
  const shown =
    el.textCase === 'upper'
      ? label.toUpperCase()
      : el.textCase === 'lower'
        ? label.toLowerCase()
        : label;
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

/** A text sized to its one line of words, widened to hold its new ones on one line too (up to TEXT_GROW_MAX), kept
 *  where its words sit; it never narrows. Anything else as it is: a text whose words already wrapped, and a text in a
 *  box well wider than its words (a layout's column), whose new words wrap within it (Work Tracker 1733). */
export function growTextToLabel<E extends FitText>(before: { type: string }, el: E): E {
  if (!fittable(el) || before.type !== 'text') return el;
  const was = before as FitText;
  const wasWords = textWordsWidth(was);
  if (wasWords > was.width || was.width > wasWords * TEXT_HUG_SLACK) return el;
  const need = Math.min(TEXT_GROW_MAX, textWordsWidth(el));
  return need > el.width ? atWidth(el, need) : el;
}

// The smallest share of its own size a text shrinks to so new words fit its box (shrinkTextToBox): below it the words
// would read as small print, so they wrap past the box instead.
export const TEXT_SHRINK_FLOOR = 0.6;

/** How many lines a text's words wrap to across its box's width, estimated as textWordsWidth estimates a line. */
export function textLinesAt(el: FitText, scale: number): number {
  const px = labelFontPx(readTextSize(el.textSize)) * scale;
  const bold = el.textBold === true || (el.fontWeight ?? 0) >= 600 ? BOLD_EM : 1;
  const room = Math.max(1, el.width - TEXT_FIT_PAD - 2 * PADDING_PX[el.padding ?? 'none']);
  const face = faceWidth(el.font) ?? 1;
  const wordEm = (w: string) =>
    Math.max(textAdvanceEm(w) * bold, [...w].length * LABEL_ESTIMATE_CHAR_EM) * face;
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
 * until the wrapped words fit the box's height, never below TEXT_SHRINK_FLOOR of its size. A text whose words already
 * fit, and anything the estimate can't size, as it is.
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
  return { ...el, textScale: Math.round(scale * 100) / 100 };
}

/**
 * A text in a column given words that no longer fit it (a layout's figure, label or note typed over, Work Tracker
 * 1733): its type scaled down until its widest word fits the box's width, so a long figure (`1,284,000`) is never cut
 * between its characters, then until its wrapped words fit the box's height (shrinkTextToBox). The width step stops at
 * TEXT_SHRINK_FLOOR of its size. A text whose words fit, and anything the estimate can't size, as it is.
 */
export function shrinkTextToColumn<E extends FitText & { height: number }>(el: E): E {
  if (!fittable(el)) return el;
  const start = el.textScale ?? 1;
  const words = (el.label ?? '').split(/\s+/).filter(Boolean);
  const widest = Math.max(0, ...words.map((w) => textWordsWidth({ ...el, label: w })));
  const across = widest > el.width ? Math.max(TEXT_SHRINK_FLOOR, el.width / widest) : 1;
  const narrowed = across < 1 ? { ...el, textScale: Math.floor(start * across * 100) / 100 } : el;
  return shrinkTextToBox(narrowed);
}
