// Words fitted to a place they were not set for (livedocuments/docs/specs/007-editor/pages-mode.md "Layouts", "Words
// that fit every page", and each product's "Content carries over"): a layout's type is set in units of the page's
// short side, so on a page it was not drawn on (US Letter turned landscape, a 5:4 post) its column can be too narrow
// for the words at that size, as a place can be for a person's own words carried into it, and the box cut a line off or
// broke a word in two. Stepped down until every word fits across and every line fits down; type that fits is left as
// it is. Pure.
import { labelFontPx, readTextSize } from '@liveworkspace/model-core/label-font';
import { BOLD_EM, textAdvanceEm } from '@liveworkspace/model-core/text-advance';
import { labelCssFont, labelWeight } from './label-weight';
import { LABEL_LINE_HEIGHT } from './svg-render-primitives';
import { textScaleHundredths, type FitText, type TextFace } from './text-fit';

// How much each step takes off, and the smallest share of its size a part is stepped to unless told otherwise.
const STEP = 0.97;
const FLOOR = 0.6;
// A line's own leading, as a share of its size, that may run past the box: no glyph is drawn in it.
const LEADING_SLACK = 0.15;

/** `el` with its type stepped down until its words fit its box, measured as the canvas sets them where the canvas's
 *  `face` is given, else by Inter's advances, to no less than `floor` of its size. */
export function fitWords<E extends FitText & { height: number }>(
  el: E,
  { face, floor = FLOOR }: { face?: TextFace; floor?: number } = {},
): E {
  const base = labelFontPx(readTextSize(el.textSize));
  const start = el.textScale ?? 1;
  const bold = el.textBold === true || (el.fontWeight ?? 0) >= 600 ? BOLD_EM : 1;
  const width = (words: string, px: number) => {
    const spread = (el.letterSpacing ?? 0) * px * [...words].length;
    const font = labelCssFont({
      weight: labelWeight(el),
      italic: el.textItalic,
      px,
      family: face?.family(el),
    });
    if (face && face.ready?.(font) !== false) return face.measure(words, font) + spread;
    return textAdvanceEm(words) * bold * px + spread;
  };
  const label = el.label ?? '';
  const shown = el.textCase === 'upper' ? label.toUpperCase() : label;
  const paragraphs = shown.split('\n').map((p) => p.split(/\s+/).filter(Boolean));
  const fits = (scale: number) => {
    const px = base * scale;
    let lines = 0;
    for (const words of paragraphs) {
      let line = '';
      lines += 1;
      for (const word of words) {
        if (width(word, px) > el.width) return false;
        const next = line ? `${line} ${word}` : word;
        if (line && width(next, px) > el.width) {
          lines += 1;
          line = word;
        } else line = next;
      }
    }
    return lines * px * LABEL_LINE_HEIGHT <= el.height + px * LEADING_SLACK;
  };
  if (fits(start)) return el;
  let scale = start;
  while (scale > start * floor && !fits(scale)) scale = Math.max(start * floor, scale * STEP);
  return { ...el, textScale: textScaleHundredths(scale, fits(scale)) };
}
