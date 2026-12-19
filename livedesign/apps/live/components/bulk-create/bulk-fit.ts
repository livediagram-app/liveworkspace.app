// A Bulk Create row's words fitted to their box (docs/specs/007-editor/bulk-create.md "Values into fields"): a box
// that hugs its words is sized to them as the editor sizes one written in, keeping the edge its alignment holds; a
// fixed box keeps its size. Then whether the words overflow: a fixed box by the page lint's rule (fixedBoxOverflows),
// a hugging one when it grows taller than the template's box or past its page.
import { fixedBoxOverflows, isBoxed, type Element, type TextElement } from '@livedesign/design';
import { hugTextSize, hugsText, type MeasureTextBlock } from '@/lib/text-hug';

type Rect = { x: number; y: number; width: number; height: number };

/** A hugging text resized to its words, keeping its alignment's edge. */
export function hugBulkText(el: TextElement, measure: MeasureTextBlock): TextElement {
  if ((el.label ?? '').trim() === '') return el;
  const size = hugTextSize(el, measure);
  const align = el.textAlignX ?? 'left';
  const x =
    align === 'right'
      ? el.x + el.width - size.width
      : align === 'center'
        ? el.x + el.width / 2 - size.width / 2
        : el.x;
  return { ...el, x, ...size };
}

/**
 * A text field once its row's words are in: fitted, and whether its words overflow. `page` is the made page's rect,
 * `template` the template's element (its box is the size the hugging one may grow to).
 */
export function fitBulkText(
  el: Element,
  template: Element,
  page: Rect,
  measure: (el: TextElement) => MeasureTextBlock,
): { el: Element; overflows: boolean } {
  if (!isBoxed(el)) return { el, overflows: false };
  if (hugsText(el)) {
    const hugged = hugBulkText(el, measure(el));
    const grew = isBoxed(template) && hugged.height > template.height + 1;
    const out =
      hugged.x < page.x - 1 ||
      hugged.y < page.y - 1 ||
      hugged.x + hugged.width > page.x + page.width + 1 ||
      hugged.y + hugged.height > page.y + page.height + 1;
    return { el: hugged, overflows: grew || out };
  }
  return { el, overflows: fixedBoxOverflows(el) };
}
