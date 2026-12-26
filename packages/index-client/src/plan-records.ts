// Plan records (liveworkspace/docs/specs/004-index/plan-records.md): an element in one app following one row of a
// liveplanner Sheet or one card of a Board, value by value, read on each reader's own access beside live data
// (live-data.ts) and sheet sources (sheet-sources.ts). The shapes every side shares: the index's route, the plan app's
// door and the reader.

import { cutText } from '@liveworkspace/model-core/text-cut';
import { isSheetId } from './sheet-sources';

// `scope` (rows): the one tab a tab-scoped reader is confined to, as SheetRangeAsk's, the index's to set.
export type PlanRecordsAsk =
  { kind: 'rows'; sheetId: string; scope?: string } | { kind: 'cards'; boardId: string };

// One row or card: its stable id, its place as people say it (a row's number, a card's "WI-12") and one value per
// field, as text.
export type PlanRecord = { id: string; n: string; values: string[] };
// A value a field may take, with its colour where the plan gives one.
export type PlanRecordChoice = { v: string; c?: string };

export type PlanRecordsDoorRead = {
  // The Sheet's or Board tab's name, and its tab.
  sourceName: string;
  tabId: string;
  fields: string[];
  records: PlanRecord[];
  // Keyed by a field's name.
  choices: Record<string, PlanRecordChoice[]>;
};
export type PlanRecordsRead = PlanRecordsDoorRead & {
  itemId: string;
  itemName: string;
  kind: PlanRecordsAsk['kind'];
  // The index's clock when it answered, epoch ms.
  readAt: number;
};

// Bounds (plan-records.md "Bounds").
export const PLAN_RECORDS_MAX = 500;
export const PLAN_RECORD_FIELDS_MAX = 26;
export const PLAN_RECORD_VALUE_MAX = 200;
export const PLAN_RECORD_CHOICES_MAX = 50;
const NAME_MAX = 200;
// A record's place: a row number or a card reference.
const PLACE_MAX = 40;

// A Board's fields, in order.
export const CARD_RECORD_FIELDS = ['Title', 'Status', 'Priority', 'Assignee', 'Labels', 'Due'];

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

// An ask from a request body, or null for a malformed one. Fields besides these are ignored.
export function readPlanRecordsAsk(raw: unknown): PlanRecordsAsk | null {
  if (!isRecord(raw)) return null;
  if (raw.kind === 'rows' && isSheetId(raw.sheetId)) {
    if (raw.scope === undefined) return { kind: 'rows', sheetId: raw.sheetId };
    return isSheetId(raw.scope) ? { kind: 'rows', sheetId: raw.sheetId, scope: raw.scope } : null;
  }
  if (raw.kind === 'cards' && isSheetId(raw.boardId))
    return { kind: 'cards', boardId: raw.boardId };
  return null;
}

const isChoice = (v: unknown): boolean =>
  isRecord(v) &&
  isText(v.v, PLAN_RECORD_VALUE_MAX) &&
  (v.c === undefined || isText(v.c, PLAN_RECORD_VALUE_MAX));

// A door's read, checked field by field (a malformed answer is the door's failure).
export function isPlanRecordsDoorRead(v: unknown): v is PlanRecordsDoorRead {
  if (!isRecord(v) || !isText(v.sourceName, NAME_MAX) || typeof v.tabId !== 'string') return false;
  const { fields, records, choices } = v;
  if (
    !Array.isArray(fields) ||
    fields.length > PLAN_RECORD_FIELDS_MAX ||
    !fields.every((f) => isText(f, PLAN_RECORD_VALUE_MAX))
  )
    return false;
  if (
    !Array.isArray(records) ||
    records.length > PLAN_RECORDS_MAX ||
    !records.every(
      (r) =>
        isRecord(r) &&
        isText(r.id, NAME_MAX) &&
        isText(r.n, PLACE_MAX) &&
        Array.isArray(r.values) &&
        r.values.length === fields.length &&
        r.values.every((x) => isText(x, PLAN_RECORD_VALUE_MAX)),
    )
  )
    return false;
  if (!isRecord(choices)) return false;
  return Object.entries(choices).every(
    ([field, list]) =>
      (fields as string[]).includes(field) &&
      Array.isArray(list) &&
      list.length <= PLAN_RECORD_CHOICES_MAX &&
      list.every(isChoice),
  );
}

// A value cut to the bound, as the door answers it.
export const recordText = (text: string): string => cutText(text, PLAN_RECORD_VALUE_MAX);
