// A card as the Inbox draws it (docs/specs/026-plan/items.md "In the Inbox", Work Tracker 1611): what the card's
// Detailed face shows, as text and the colours the face paints it with, so a page outside liveplanner can draw the
// card itself rather than its board's picture. Only what the type's Detailed face shows: never a field its type
// hides, its comments, history or attachments. Pure.

import {
  PRIORITY_LABELS,
  cardRef,
  customFieldText,
  isCustomCardField,
  isPriority,
  itemAssignee,
  itemLabels,
  itemTitle,
  typeCardDisplay,
  typeIn,
  type CustomFieldKind,
  type Item,
  type ItemTypeDef,
  type Priority,
} from '@liveplanner/items';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { PRIORITY_COLOURS, labelColour } from './plan-palette';

/** At most this many of the card's custom fields. */
export const CARD_PREVIEW_FIELDS_MAX = 4;
/** At most this many labels. */
export const CARD_PREVIEW_LABELS_MAX = 6;
/** The description's opening, in characters. */
export const CARD_PREVIEW_TEXT_MAX = 200;
/** One field's value, in characters. */
export const CARD_PREVIEW_VALUE_MAX = 80;
// How much of a description is read for its opening: ten times what is kept, so a long run of marks still leaves
// words, and the link patterns never scan a whole long description (each is quadratic on unclosed brackets).
const CARD_PREVIEW_SCAN_MAX = CARD_PREVIEW_TEXT_MAX * 10;

export type CardPreview = {
  /** "WI-1592"; '' for a card of no number. */
  ref: string;
  title: string;
  type: { id: string; label: string; color: string; glyph: string };
  /** Its level, its name ("High") and the colour its signal is drawn in. */
  priority: { level: Priority; label: string; color: string } | null;
  description: string | null;
  fields: { label: string; value: string }[];
  /** Each label with its swatch, as its chips draw it. */
  labels: { name: string; color: string }[];
  assignee: { name: string; color: string } | null;
};

// Kinds whose value only another card or a picture could show, or that hold no value of their own.
const SKIPPED: ReadonlySet<CustomFieldKind> = new Set<CustomFieldKind>([
  'card',
  'calculated',
  'image',
  'comments',
]);

const cut = (text: string, max: number) =>
  text.length > max ? `${cutText(text, max - 1).trimEnd()}…` : text;

/** A description's opening as one quiet run: links and images to their words, markdown marks dropped, whitespace
 *  run together. */
export function cardPreviewText(text: string): string {
  return text
    .slice(0, CARD_PREVIEW_SCAN_MAX)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+)/gm, '')
    .replace(/[*_~`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cardPreviewOf(item: Item, types: readonly ItemTypeDef[]): CardPreview {
  const type = typeIn(types, item.type);
  const shows = new Set<string>(typeCardDisplay(type, 'detailed'));
  const priority = item.fields['priority'];
  const description = item.fields['description'];
  const text =
    shows.has('description') && typeof description === 'string' ? cardPreviewText(description) : '';
  const fields: CardPreview['fields'] = [];
  for (const def of type.custom ?? []) {
    if (fields.length >= CARD_PREVIEW_FIELDS_MAX) break;
    if (!isCustomCardField(def.id) || !shows.has(def.id) || SKIPPED.has(def.kind)) continue;
    const value = customFieldText(def, item.fields[def.id]);
    if (value) fields.push({ label: def.label, value: cut(value, CARD_PREVIEW_VALUE_MAX) });
  }
  const assignee = shows.has('assignee') ? itemAssignee(item) : undefined;
  const labels = shows.has('labels') ? itemLabels(item).slice(0, CARD_PREVIEW_LABELS_MAX) : [];
  return {
    ref: cardRef(item, types),
    title: itemTitle(item) || 'Untitled',
    type: { id: type.id, label: type.label, color: type.color, glyph: type.glyph },
    priority:
      shows.has('priority') && isPriority(priority)
        ? { level: priority, label: PRIORITY_LABELS[priority], color: PRIORITY_COLOURS[priority] }
        : null,
    description: text ? cut(text, CARD_PREVIEW_TEXT_MAX) : null,
    fields,
    labels: labels.map((name) => ({ name, color: labelColour(name) })),
    assignee: assignee ? { name: assignee.name, color: assignee.color } : null,
  };
}
