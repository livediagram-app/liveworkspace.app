// The values a style field takes (docs/specs/024-agents/edit-operations.md "The vocabulary", livediagram/docs/specs/015-api/mcp-server.md
// §4.4 "Values checked"): the closed vocabularies of the stored fields an agent writes most, in one place, so an
// edit operation's `set` and the MCP's whole-element check refuse the same values the same way. A value off its list
// used to be stored and drawn wrong in silence (`textSize: "xl"` drew tiny overlapping text).

import {
  BOX_STYLE_VALUES,
  arrowStrokeIssue,
  numberFits,
} from '@liveworkspace/element-model/element-field-values';
import { BORDER_DASH_ARRAY } from '@liveworkspace/model-core/border-style';
import { FONTS } from '@liveworkspace/model-core/fonts';
import { ICON_WEIGHTS } from '@liveworkspace/model-core/icon-weight';

export const ELEMENT_FIELD_VALUES: Readonly<Record<string, readonly string[]>> = {
  ...BOX_STYLE_VALUES,
  textSize: ['sm', 'md', 'lg', 'scale'],
  textAlignX: ['left', 'center', 'right'],
  textAlignY: ['top', 'middle', 'bottom'],
  iconPosition: ['left', 'right', 'above', 'below'],
  strokeStyle: Object.keys(BORDER_DASH_ARRAY),
  borderRadius: ['none', 'sm', 'md', 'lg', 'full'],
  // A line-art icon's stroke (icon-weight.ts): an icon's strokeWidth is not its weight.
  iconWeight: ICON_WEIGHTS,
  // The editor's faces (fonts.ts): a family name ("serif", "Georgia") drew in the tab's font in silence.
  font: FONTS.map((f) => f.id),
};

// Why a field's value is off its list, as a sentence ending in the values it takes; null when it fits or the field
// has no closed list. `type` is the element's, for a field whose values turn on it (an arrow's strokeWidth is px).
export function fieldValueIssue(key: string, value: unknown, type?: string): string | null {
  const arrowStroke = arrowStrokeIssue(key, value, type);
  if (arrowStroke) return arrowStroke;
  const values = Object.hasOwn(ELEMENT_FIELD_VALUES, key) ? ELEMENT_FIELD_VALUES[key]! : null;
  if (!values || value === undefined || value === null || values.includes(value as string))
    return null;
  if (numberFits(key, value, type)) return null;
  return `${key} ${JSON.stringify(value)} is not one of ${values.join(', ')}`;
}

export { fieldTakes } from '@liveworkspace/element-model/element-field-values';
