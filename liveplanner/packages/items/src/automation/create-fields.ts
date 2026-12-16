// Automations: the fields a Create Card sets on the new card, each read from its filled-in text as the field's kind
// takes it (docs/specs/026-plan/automations.md "Create Card's Description and fields"; blueprint automations.md
// "Create Card's Description and fields"). Text a field can't take leaves it empty, with why, and never fails the run:
// a webhook's payload is another tool's, and the card is still made. Pure.

import { cutText } from '@liveworkspace/model-core/text-cut';
import type { ItemFieldValue } from '../item';
import { isEmailAddress, type CustomFieldDef } from '../item-types';
import { imageFieldValue } from '../image-values';
import { ITEM_LONG_TEXT_MAX } from '../limits';
import { AUTOMATION_TEXT_MAX } from './types';

// The kinds a Create Card sets, in the order the save's refusal names them.
export const CREATE_FIELD_KINDS = ['text', 'longtext', 'choice', 'link', 'email', 'image'] as const;
export type CreateFieldKind = (typeof CREATE_FIELD_KINDS)[number];

// Each kind as a person reads it ("Long Text"), for the save's refusal and the builder.
export const CREATE_FIELD_KIND_WORDS: Readonly<Record<string, string>> = {
  text: 'Text',
  longtext: 'Long Text',
  choice: 'Choice',
  link: 'Link',
  email: 'Email',
  image: 'Image',
  number: 'Number',
  currency: 'Currency',
  percent: 'Percent',
  duration: 'Duration',
  date: 'Date',
  datetime: 'Date and Time',
  daterange: 'Date Range',
  checkbox: 'Checkbox',
  pullrequest: 'Pull Request',
  phone: 'Phone',
  multichoice: 'Multiple Choice',
  risk: 'Risk',
  rating: 'Rating',
  card: 'Card',
  calculated: 'Calculated',
  person: 'Person',
  labels: 'Labels',
  colour: 'Colour',
  checklist: 'Checklist',
  comments: 'Comments',
  votes: 'Votes',
};

/** Whether a Create Card may set a field of this kind. */
export const isCreateFieldKind = (kind: string): kind is CreateFieldKind =>
  (CREATE_FIELD_KINDS as readonly string[]).includes(kind);

// The longest picture id the media service gives: the api's IMAGE_ID_MAX (apps/api/src/plan-room/image-grants.ts),
// repeated here so this package stays free of the api. The service's ids are UUIDs, well inside it.
export const MEDIA_IMAGE_ID_MAX = 200;

const isIdChar = (c: number) =>
  (c >= 48 && c <= 57) || // 0-9
  (c >= 65 && c <= 90) || // A-Z
  (c >= 97 && c <= 122) || // a-z
  c === 45 || // -
  c === 95; // _

/** Whether text reads as a picture id at the media service: 1 to 200 letters, digits, `-` or `_`. One pass, left to
 *  right, no pattern. */
export function isMediaImageId(text: string): boolean {
  if (text.length === 0 || text.length > MEDIA_IMAGE_ID_MAX) return false;
  for (let i = 0; i < text.length; i += 1) if (!isIdChar(text.charCodeAt(i))) return false;
  return true;
}

/** Whether text is an `http://` or `https://` address with a host. */
export function isWebAddress(text: string): boolean {
  if (/\s/.test(text)) return false;
  try {
    const url = new URL(text);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname !== '';
  } catch {
    return false;
  }
}

/** A field's value from its filled-in text, or why it is left empty (`''` for text that filled in to nothing, which
 *  needs no word). The field's kind must be one of CREATE_FIELD_KINDS. */
export function createFieldValue(
  def: Pick<CustomFieldDef, 'kind' | 'options' | 'multiple'>,
  filled: string,
): { value: ItemFieldValue } | { empty: string } {
  const text = filled.trim();
  if (text === '') return { empty: '' };
  switch (def.kind) {
    case 'text':
      return { value: cutText(text, AUTOMATION_TEXT_MAX) };
    case 'longtext':
      return { value: cutText(text, ITEM_LONG_TEXT_MAX) };
    case 'choice': {
      const key = text.toLowerCase();
      const option = def.options?.find((o) => o.trim().toLowerCase() === key);
      return option !== undefined ? { value: option } : { empty: 'no such option' };
    }
    case 'link':
      return isWebAddress(text) ? { value: text } : { empty: 'not a web address' };
    case 'email':
      return isEmailAddress(text) ? { value: text } : { empty: 'not an email address' };
    case 'image': {
      const value = isMediaImageId(text) ? imageFieldValue(def, [text]) : undefined;
      return value !== undefined ? { value } : { empty: 'not a picture id' };
    }
    default:
      return { empty: 'a field a rule never sets' };
  }
}
