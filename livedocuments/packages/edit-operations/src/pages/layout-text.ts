// A layout's text slots on a livedocuments page (docs/specs/024-agents/pages-for-agents.md "Text slots"): the slots
// read from the layout as built, and the change's words written into them, through the code livedesign's layouts
// share (@liveworkspace/edit-operations/layout-slots). A headline given longer words is refitted as the layout fits
// its own.
import {
  fillLayoutSlots,
  layoutSlots,
  type LayoutText,
  type LayoutTextSlot,
  type SlotElement,
} from '@liveworkspace/edit-operations/layout-slots';
import {
  LABEL_LINE_HEIGHT,
  labelFontPx,
  shrinkTextToBox,
  type Element,
  type TextSize,
} from '@livedocuments/document';
import { figureTextScale, headlineTextScale } from '@livedocuments/templates';

/** The px a text's words draw at: its size, scaled. */
export function textPxOf(el: SlotElement): number {
  const { textSize, textScale } = el as { textSize?: TextSize; textScale?: unknown };
  return labelFontPx(textSize) * (typeof textScale === 'number' ? textScale : 1);
}

// shrinkTextToBox steps a text's type down until its words fit, then rounds the scale to two places, which can round
// it back up past where they fit (1.13 stepped to 0.956 fits; 0.96 wraps again). The fill keeps a scale the same check
// passes: where the rounded one would not fit, the hundredth below it (the floor's case, words that fit at no size it
// allows, kept as shrinkTextToBox leaves it).
function shrinkToBox<E extends Extract<Element, { type: 'text' }>>(el: E): E {
  const out = shrinkTextToBox(el);
  if (out === el || shrinkTextToBox(out) === out) return out;
  const down = { ...out, textScale: Math.round(((out.textScale as number) - 0.01) * 100) / 100 };
  return shrinkTextToBox(down) === down ? down : out;
}

// A headline the layout kit fitted to its box (large type, scaled, centred down its box): refitted to its new words,
// never grown past the layout's own size. Any other text keeps its box and shrinks its type to hold longer words (a
// column's heading that would wrap onto the line under it), never below the floor shrinkTextToBox keeps.
function relabel(el: Element, label: string, slot: string): Element {
  const fields = el as { textSize?: unknown; textScale?: unknown; textAlignY?: unknown };
  const headline =
    slot === 'title' &&
    el.type === 'text' &&
    fields.textSize === 'lg' &&
    typeof fields.textScale === 'number' &&
    fields.textAlignY === 'middle';
  // A figure of one word (`£12.4m`) never wraps by the line count shrinkTextToBox reads, but the canvas breaks it
  // between its characters, and one of two words (`9 days`) in a box one line tall wraps past it: its type shrinks
  // until the words fit the box's width on one line (`figureTextScale`, a bold figure's glyphs and the room the
  // canvas keeps inside the box).
  const figure =
    slot.startsWith('figures') &&
    el.type === 'text' &&
    typeof fields.textScale === 'number' &&
    !label.includes('\n') &&
    (!/\s/.test(label.trim()) || el.height < textPxOf(el) * LABEL_LINE_HEIGHT * 2);
  if (figure) {
    const across = (figureTextScale(el.width, label.trim()) * labelFontPx('lg')) / textPxOf(el);
    const fitted = Math.floor(Math.min(1, across) * (fields.textScale as number) * 100) / 100;
    return shrinkToBox({ ...el, label, textScale: fitted });
  }
  if (!headline) return el.type === 'text' ? shrinkToBox({ ...el, label }) : { ...el, label };
  const fitted = headlineTextScale(el.width, el.height, label);
  return { ...el, label, textScale: Math.min(fields.textScale as number, fitted) };
}

/** The layout's elements with the change's words in their slots, the lines for what they could not hold, and the
 *  slots of the texts left. */
export function layoutTextOf(
  built: readonly Element[],
  text: LayoutText | undefined,
): { elements: Element[]; lines: string[]; slots: LayoutTextSlot[] } {
  if (!text)
    return {
      elements: [...built],
      lines: [],
      slots: layoutSlots(built, textPxOf).map((s) => ({ ...s, sample: true as const })),
    };
  const filled = fillLayoutSlots(built, text, textPxOf, relabel);
  return { ...filled, elements: oneSizeFigures(built, filled.elements) };
}

// Figures the layout set at one size (The Change's before and after, Three Big Numbers) stay at one size: when the
// words written into one shrink it, the others take the same size.
function oneSizeFigures(built: readonly Element[], elements: Element[]): Element[] {
  const sizeOf = (el: Element) => {
    const { textSize, textScale } = el as { textSize?: unknown; textScale?: unknown };
    return el.type === 'text' && typeof textScale === 'number'
      ? `${String(textSize)}|${textScale}`
      : undefined;
  };
  const figures = new Set(
    layoutSlots(built, textPxOf)
      .filter((s) => s.slot?.startsWith('figures'))
      .map((s) => s.id),
  );
  const groups = new Map<string, string[]>();
  for (const el of built) {
    const key = figures.has(el.id) ? sizeOf(el) : undefined;
    if (key) groups.set(key, [...(groups.get(key) ?? []), el.id]);
  }
  const scaleOf = new Map<string, number>();
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    // Every one was keyed by its own textScale, and the refit keeps a text's scale a number.
    const scales = elements
      .filter((el) => ids.includes(el.id))
      .map((el) => (el as { textScale: number }).textScale);
    const least = Math.min(...scales);
    for (const id of ids) scaleOf.set(id, least);
  }
  return elements.map((el) =>
    scaleOf.has(el.id) && (el as { textScale?: number }).textScale !== scaleOf.get(el.id)
      ? ({ ...el, textScale: scaleOf.get(el.id) } as Element)
      : el,
  );
}
