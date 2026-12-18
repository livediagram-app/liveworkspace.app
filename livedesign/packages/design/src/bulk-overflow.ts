// Whether a Bulk Create row's words overflow a fixed box (docs/specs/007-editor/bulk-create.md "Values into fields"):
// the page lint's rule (livedesign/packages/page-lint text-overflow), wrapped as every headless render wraps them. A
// word wider than the box's line breaks across lines, or the words need more lines than the box holds. A box set to
// Scale fits its words by its size, so never overflows. A box that hugs its words is the editor's to judge (it
// measures with the DOM).
import {
  estimatedLabelMeasure,
  fontSizeFor,
  LABEL_LINE_HEIGHT,
  wrapLabel,
} from '@liveworkspace/element-model/svg-render-primitives';
import type { BoxedElement } from './element-union';
import { labelTextScale } from './label-text-scale';
import { labelRoom } from './svg-render-describe';

export function fixedBoxOverflows(
  el: BoxedElement & { label?: string },
): boolean {
  const label = el.label ?? '';
  if (label.trim() === '' || el.textSize === 'scale') return false;
  const px = fontSizeFor(el.textSize) * labelTextScale(el);
  const measure = estimatedLabelMeasure(px);
  const room = labelRoom(el);
  let widest = 0;
  for (const word of label.split(/\s+/)) widest = Math.max(widest, measure(word));
  if (widest > room.width + 1) return true;
  const lines = wrapLabel(label, room.width, measure, true).length;
  const holds = Math.max(1, Math.floor((room.height + px * 0.25) / (px * LABEL_LINE_HEIGHT)));
  return lines > holds;
}
