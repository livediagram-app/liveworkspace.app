// The shared per-element deltas, and the one this editor makes from a tick.
import type { Element } from './element-types';
import type { ElementDelta } from '@liveworkspace/design-model/element-deltas';

export * from '@liveworkspace/design-model/element-deltas';

// The tick a press on row `index` sends: the row's opposite state, named by
// index and text. Null when there is no such row.
export function checklistDeltaFor(el: Element, index: number): ElementDelta | null {
  if (el.type !== 'shape') return null;
  const item = el.checklistItems?.[index];
  if (!item) return null;
  return { kind: 'check', index, text: item.text, done: !item.done };
}
