// A setting of an item changed, as an app reports it and the index keeps it (liveworkspace/docs/specs/004-index/
// one-explorer-contracts.md "The event log", Work Tracker 1657): `setting_changed`, one event per key the app gives it,
// so a report sent again lands on the same event. The one rule for its words, which the app applies as it writes the
// report and the index applies again as it takes it.
import { cutText } from '@liveworkspace/model-core/text-cut';
import { ITEM_SETTING_KEY_MAX, ITEM_SETTING_TEXT_MAX } from './constants';
import type { ItemSettingChange } from './types';

const KEY_CHARS = /^[A-Za-z0-9_-]+$/;

/** An app's key for one change: 1 to ITEM_SETTING_KEY_MAX of `A-Za-z0-9_-` (a UUID is one). */
export const isItemSettingKey = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= ITEM_SETTING_KEY_MAX &&
  KEY_CHARS.test(value);

// Control characters (C0, DEL and C1) and runs of space: never part of a setting's words.
// oxlint-disable-next-line no-control-regex -- the control range is the point
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/g;
const SPACES = /\s+/g;

/** One of a change's words as kept: control characters dropped, runs of space made one, trimmed, cut to
 *  ITEM_SETTING_TEXT_MAX. Null when nothing is left. Linear in the text. */
function cleanText(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const text = cutText(
    raw.replace(CONTROL, ' ').replace(SPACES, ' ').trim(),
    ITEM_SETTING_TEXT_MAX,
  ).trim();
  return text || null;
}

/** A report's `setting`: its words as kept, or null when it is not `{name, to, from}`, each with words in it. */
export function parseItemSettingChange(value: unknown): ItemSettingChange | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { name, to, from } = value as Record<string, unknown>;
  const kept = { name: cleanText(name), to: cleanText(to), from: cleanText(from) };
  if (!kept.name || !kept.to || !kept.from) return null;
  return { name: kept.name, to: kept.to, from: kept.from };
}

/** The event id a change is kept under in the index. */
export const settingChangedEventId = (itemId: string, key: string): string => `sc:${itemId}:${key}`;
