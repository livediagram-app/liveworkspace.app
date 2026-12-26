// The values a style field takes (docs/specs/024-agents/edit-operations.md "The vocabulary", docs/specs/015-api/mcp-server.md
// §4.4 "Values checked"): the closed vocabularies of the stored fields an agent writes most, in one place, so an
// edit operation's `set` and the MCP's whole-element check refuse the same values the same way. A value off its list
// used to be stored and drawn wrong in silence (`textSize: "xl"` drew tiny overlapping text).
//
// The vocabulary of the kinds livedesign and livedocuments hold; a product with kinds of its own (a boundary, an org
// chart's person, a sequence) keeps its own list in its model package.

import { ACCENT_EDGES } from './accent-edge';
import { ARROWHEAD_SHAPES, ARROW_THICKNESS_PX } from './arrow-style';
import { ALL_ANCHORS } from './arrow-types';
import { ATTACH_POINTS } from './attachment';
import { PADDING_PX } from '@liveworkspace/model-core/basics';
import { BORDER_DASH_ARRAY, BORDER_STROKE_PX } from '@liveworkspace/model-core/border-style';
import { CARD_MEDIA } from './card';
import { CHIP_LOOKS } from './chip';
import { PYRAMID_VARIANTS } from './concept';
import { FONTS } from '@liveworkspace/model-core/fonts';
import { ICON_WEIGHTS } from '@liveworkspace/model-core/icon-weight';
import { STACK_ALIGNS, STACK_DIRECTIONS } from './stack';

// A box's border weight and padding, by name (a number, or a name off the list, drew the default or put NaN into the
// drawing). An arrow's strokeWidth is a number of px instead: see arrowStrokeIssue. Every product's own list spreads
// these.
export const BOX_STYLE_VALUES = {
  strokeWidth: Object.keys(BORDER_STROKE_PX),
  padding: Object.keys(PADDING_PX),
} as const;

const ARROW_STROKES = `a number of px on an arrow (${Object.entries(ARROW_THICKNESS_PX)
  .map(([name, px]) => `${px} is ${name}`)
  .join(', ')})`;

/** What `key` takes on an element of `type`, as a refusal's hint: the names on its list, or px for an arrow's
 *  strokeWidth. */
export const fieldTakes = (key: string, values: readonly string[], type?: string): string =>
  `${key} takes ${key === 'strokeWidth' && type === 'arrow' ? ARROW_STROKES : values.join(', ')}.`;

/** Whether `value`, off `key`'s list or a number, fits all the same: a pixel text size (a custom size, or the one a
 *  Step number derives from its disc; the renderer clamps it), or an arrow's strokeWidth. */
export const numberFits = (key: string, value: unknown, type?: string): boolean =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  (key === 'textSize' || (key === 'strokeWidth' && (type === undefined || type === 'arrow')));

/** Why an arrow's named strokeWidth ("thick", a box's) does not fit; null for every other field, type or value. */
export const arrowStrokeIssue = (key: string, value: unknown, type?: string): string | null =>
  key === 'strokeWidth' && type === 'arrow' && typeof value === 'string'
    ? `${key} ${JSON.stringify(value)} is not ${ARROW_STROKES}`
    : null;

export const ELEMENT_FIELD_VALUES: Readonly<Record<string, readonly string[]>> = {
  ...BOX_STYLE_VALUES,
  textSize: ['sm', 'md', 'lg', 'scale'],
  textAlignX: ['left', 'center', 'right'],
  textAlignY: ['top', 'middle', 'bottom'],
  iconPosition: ['left', 'right', 'above', 'below'],
  arrowStyle: ['straight', 'angled', 'curved'],
  arrowEnds: ['to', 'from', 'both', 'none'],
  arrowheadShape: ARROWHEAD_SHAPES,
  arrowheadStartShape: ARROWHEAD_SHAPES,
  strokeStyle: Object.keys(BORDER_DASH_ARRAY),
  borderRadius: ['none', 'sm', 'md', 'lg', 'full'],
  // The diagram-building kinds (docs/specs/009-elements/): accent edge, card, badge / step, pyramid.
  accentEdge: ACCENT_EDGES,
  cardMedia: CARD_MEDIA,
  chipLook: CHIP_LOOKS,
  attachAt: ATTACH_POINTS,
  pointerAnchor: ALL_ANCHORS,
  pyramidVariant: PYRAMID_VARIANTS,
  // Round 2 (docs/specs/009-elements/stack.md).
  stackDirection: STACK_DIRECTIONS,
  stackAlign: STACK_ALIGNS,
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
