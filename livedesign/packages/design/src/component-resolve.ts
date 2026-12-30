// The shared instance resolving, and the Overrides section's rows.
import type { DesignComponent, InstanceElement } from './components';
import type { Element } from './element-types';
import { cutText } from '@liveworkspace/model-core/text-cut';
import type { ComponentOverride } from '@liveworkspace/design-model/components';

export * from '@liveworkspace/design-model/component-resolve';

/** One element of a main an instance may override, and what it takes: text, colours and an icon. */
export type OverrideTarget = {
  elementId: string;
  name: string;
  fields: ('label' | 'fillColor' | 'strokeColor' | 'textColor' | 'iconId')[];
  main: Element;
};

/** The main's elements that take an override, in the main's order, each named by its text or kind. */
export function componentOverrideTargets(main: DesignComponent): OverrideTarget[] {
  const out: OverrideTarget[] = [];
  for (const el of main.elements) {
    const fields: OverrideTarget['fields'] = [];
    const anyEl = el as { label?: unknown; iconId?: unknown; type: string };
    const hasText =
      el.type !== 'freehand' &&
      el.type !== 'path' &&
      el.type !== 'table' &&
      typeof anyEl.label === 'string' &&
      anyEl.label.trim() !== '';
    if (hasText) fields.push('label');
    const glyph = el.type === 'shape' && el.shape === 'icon';
    if (el.type !== 'arrow' && el.type !== 'text' && !glyph) fields.push('fillColor');
    if (el.type !== 'text') fields.push('strokeColor');
    if (hasText || el.type === 'text') fields.push('textColor');
    if (typeof anyEl.iconId === 'string') fields.push('iconId');
    if (fields.length === 0) continue;
    const label = typeof anyEl.label === 'string' ? anyEl.label.replace(/\s+/g, ' ').trim() : '';
    out.push({ elementId: el.id, name: cutText(label, 40) || kindName(el), fields, main: el });
  }
  return out;
}

function kindName(el: Element): string {
  if (el.type === 'shape') return el.shape === 'icon' ? 'Icon' : 'Shape';
  if (el.type === 'arrow') return 'Arrow';
  if (el.type === 'freehand') return 'Drawing';
  return el.type.charAt(0).toUpperCase() + el.type.slice(1);
}

/** The instance's overrides with one field set or (value undefined) cleared; empty entries drop out. */
export function withOverride(
  instance: InstanceElement,
  elementId: string,
  field: keyof ComponentOverride,
  value: string | undefined,
): InstanceElement {
  const all = { ...(instance.componentOverrides ?? {}) };
  const entry = { ...(all[elementId] ?? {}) };
  if (value === undefined) delete entry[field];
  else entry[field] = value;
  if (Object.keys(entry).length) all[elementId] = entry;
  else delete all[elementId];
  const next = { ...instance };
  if (Object.keys(all).length) next.componentOverrides = all;
  else delete next.componentOverrides;
  return next;
}
