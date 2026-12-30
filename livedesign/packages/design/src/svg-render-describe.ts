// The shared export descriptor, and what the canvas asks of a label's box.
import { defaultPadding } from '@liveworkspace/design-model/colors';
import type { BoxedElement } from './element-types';
import { PADDING_PX } from './index';
import { selfLabelled } from '@liveworkspace/design-model/svg-render-describe';
import { labelBodyInset } from '@liveworkspace/element-model/label-body';
import { pageBodyTop } from '@liveworkspace/element-model/svg-render-page';
import { labelMaxWidth } from '@liveworkspace/element-model/svg-render-primitives';

export * from '@liveworkspace/design-model/svg-render-describe';

// Whether an export prints the element's label as the ordinary centred, wrapped label: not a table,
// stroke, path, code block, legend or checklist (each draws its own), nor a self-labelled shape.
export function drawsStandardLabel(el: BoxedElement): boolean {
  if (el.type === 'table' || el.type === 'freehand' || el.type === 'path') return false;
  if (
    el.type === 'shape' &&
    (el.shape === 'code-block' ||
      el.shape === 'legend' ||
      el.shape === 'checklist' ||
      el.shape === 'tab-window' ||
      el.shape === 'instance')
  )
    return false;
  return !selfLabelled(el);
}

// The room the ordinary label wraps in: the width it may run to and the height between its padding,
// exactly as `describeBoxedExport` lays the label out (a page's body starts under its masthead).
export function labelRoom(el: BoxedElement): { width: number; height: number } {
  const pad = PADDING_PX[el.padding ?? defaultPadding(el)];
  const body = labelBodyInset(el);
  const bodyTop =
    el.type === 'shape' && el.shape === 'page' ? pageBodyTop(el, pad) : el.y + body.top;
  const bodyBottom = el.y + el.height - body.bottom;
  return { width: labelMaxWidth(el, pad), height: bodyBottom - pad - (bodyTop + pad) };
}
