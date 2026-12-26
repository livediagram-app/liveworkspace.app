// A Plan card's picture for the Inbox's reading pane (liveworkspace/docs/specs/004-index/inbox-reading.md "The
// picture", blueprint inbox.md "The card picture"): liveplanner's `GET /projects/:id/items/:card/preview` answer read
// into an `InboxCardPreview`. The answer crosses apps, so only well-formed parts are kept and each is cut to its cap:
// a bad answer draws less, never throws. Without a title or a type label it is no card at all (null).

import { cutText } from '@liveworkspace/model-core/text-cut';
import type { InboxCardPreview } from './types';

/** At most this many fields, labels; each text cut to these lengths (the api's own caps, held here too). */
export const INBOX_CARD_FIELDS_MAX = 4;
export const INBOX_CARD_LABELS_MAX = 6;
export const INBOX_CARD_TEXT_MAX = 200;
export const INBOX_CARD_VALUE_MAX = 80;
// A title, a type's or field's name, a label or a person's name.
const NAME_MAX = 200;

const PRIORITIES = new Set(['urgent', 'high', 'medium', 'low']);
// A colour the face may paint with: #rgb or #rrggbb only, never a CSS expression.
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

const record = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  if (!t) return null;
  return t.length > max ? `${cutText(t, max - 1).trimEnd()}…` : t;
};

const colour = (v: unknown): string | null => (typeof v === 'string' && HEX.test(v) ? v : null);

/** The answer's `preview`, or null when it holds no card. */
export function inboxCardPreviewOf(body: unknown): InboxCardPreview | null {
  const p = record(record(body)?.['preview']);
  if (!p) return null;
  const type = record(p['type']);
  const title = text(p['title'], NAME_MAX);
  const typeLabel = text(type?.['label'], NAME_MAX);
  if (!title || !type || !typeLabel) return null;
  const fields: InboxCardPreview['fields'] = [];
  for (const f of Array.isArray(p['fields']) ? p['fields'] : []) {
    if (fields.length >= INBOX_CARD_FIELDS_MAX) break;
    const r = record(f);
    const label = text(r?.['label'], NAME_MAX);
    const value = text(r?.['value'], INBOX_CARD_VALUE_MAX);
    if (label && value) fields.push({ label, value });
  }
  const labels: InboxCardPreview['labels'] = [];
  for (const l of Array.isArray(p['labels']) ? p['labels'] : []) {
    if (labels.length >= INBOX_CARD_LABELS_MAX) break;
    const r = record(l);
    const name = text(r?.['name'], NAME_MAX);
    if (name) labels.push({ name, color: colour(r?.['color']) });
  }
  const a = record(p['assignee']);
  const assigneeName = text(a?.['name'], NAME_MAX);
  const pr = record(p['priority']);
  const level = pr?.['level'];
  const priorityLabel = text(pr?.['label'], NAME_MAX);
  return {
    ref: text(p['ref'], 40) ?? '',
    title,
    type: { id: text(type['id'], NAME_MAX) ?? '', label: typeLabel, color: colour(type['color']) },
    priority:
      typeof level === 'string' && PRIORITIES.has(level) && priorityLabel
        ? {
            level: level as NonNullable<InboxCardPreview['priority']>['level'],
            label: priorityLabel,
            color: colour(pr?.['color']),
          }
        : null,
    description: text(p['description'], INBOX_CARD_TEXT_MAX),
    fields,
    labels,
    assignee: assigneeName ? { name: assigneeName, color: colour(a?.['color']) } : null,
  };
}
