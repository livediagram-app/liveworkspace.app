// What an element holds in pixels of its own, scaled with its box when a page re-fit scales the page's content as one
// (docs/specs/007-editor/pages-mode.md "Sizes"): a table's set column widths and row heights, a pointer note's tip, and
// a step's number. A badge is the size of its text wherever it is (attachment.ts settles it), so it keeps its size.
// Pure.
import { stepFontPx } from './chip';
import type { Element, ShapeElement, TableElement } from './element';
import { isPointerNote, pointerTipOf } from './pointer-note';

const r = (n: number) => Math.round(n * 100) / 100;
const sizes = (list: readonly (number | null)[]) => (s: number) =>
  list.map((v) => (v == null ? null : r(v * s)));

/** Whether a scaled element's words take the scale (`textScale`): a badge and a step size their own. */
export function takesTextScale(el: Element): boolean {
  if (el.type === 'text') return true;
  return el.type === 'shape' && el.shape !== 'badge' && el.shape !== 'step';
}

/** Whether a scaled element's box takes the scale: not a badge, whose box is its text's. */
export function takesBoxScale(el: Element): boolean {
  return !(el.type === 'shape' && el.shape === 'badge');
}

/** The fields of `el` measured in pixels, as they are at scale `s`; nothing for an element that has none. */
export function scaledParts(el: Element, s: number): Partial<TableElement> | Partial<ShapeElement> {
  if (el.type === 'table')
    return {
      ...(el.colWidths ? { colWidths: sizes(el.colWidths)(s) } : {}),
      ...(el.rowHeights ? { rowHeights: sizes(el.rowHeights)(s) } : {}),
    };
  if (isPointerNote(el)) {
    const tip = pointerTipOf(el);
    return { pointerTip: { x: r(tip.x * s), y: r(tip.y * s) } };
  }
  if (el.type === 'shape' && el.shape === 'step')
    return { textSize: stepFontPx(Math.min(el.width, el.height) * s) };
  return {};
}
