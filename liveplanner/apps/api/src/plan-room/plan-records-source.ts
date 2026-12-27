// A plan's rows and cards as records for a shape in another app to follow (liveworkspace/docs/specs/004-index/
// plan-records.md, docs/specs/015-api/api.md "Plan records"): one Sheet's rows under its first, or one Board's cards,
// each as text, with the values a field may take. Runs in the plan's room. Reads only the records' values: never a
// formula's text, a format, a comment, a hidden row or column, or a card's description, comments or other fields.
import {
  PRIORITIES,
  PRIORITY_LABELS,
  cardRefOrKey,
  isPriority,
  itemAssignee,
  itemLabels,
  itemTitle,
  projectBoard,
  type Item,
} from '@liveplanner/items';
import { PRIORITY_COLOURS } from '@liveplanner/project';
import {
  cellKey,
  columnLetters,
  displayValue,
  filteredOutRows,
  layoutIndex,
  posRangeOf,
} from '@liveplanner/sheets';
import type { PlanRecordsResult } from '@liveworkspace/index-app';
import {
  CARD_RECORD_FIELDS,
  PLAN_RECORD_CHOICES_MAX,
  PLAN_RECORD_FIELDS_MAX,
  PLAN_RECORDS_MAX,
  recordText,
  type PlanRecord,
  type PlanRecordChoice,
  type PlanRecordsAsk,
} from '@liveworkspace/index-client';
import type { PlanEnv } from '../types';
import { EXPORT_LOCALE, sheetWorkbook } from './plan-export';
import { boardOf, readPlan } from './plan-data-source';

// Each name once: a repeated header gains " (2)", " (3)", so every field is one rule's to name.
function uniqueNames(names: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    return n === 1 ? name : recordText(`${name} (${n})`);
  });
}

const choicesOf = (opts: readonly { v: string; c?: string }[]): PlanRecordChoice[] =>
  opts
    .slice(0, PLAN_RECORD_CHOICES_MAX)
    .map((o) => ({ v: recordText(o.v), ...(o.c ? { c: recordText(o.c) } : {}) }));

export async function readPlanRows(
  env: PlanEnv,
  planId: string,
  sheetId: string,
  scope: string | null = null,
): Promise<PlanRecordsResult> {
  const found = await sheetWorkbook(env, planId, sheetId, scope);
  if (found === null || found === 'no_sheet') return { status: 'not_found' };
  const { wb, sheet } = found;
  const { layout } = sheet;
  const ix = layoutIndex(layout);
  const extent = wb.filled(sheet.id);
  // The shown columns of the filled extent, from the first.
  const cols: number[] = [];
  for (let c = 0; c < extent.cols && cols.length < PLAN_RECORD_FIELDS_MAX; c++) {
    if (!ix.hiddenCols.has(layout.cols[c]!)) cols.push(c);
  }
  const text = (r: number, c: number) =>
    recordText(
      displayValue(
        wb.value(sheet.id, r, c),
        sheet.cells.get(cellKey(layout.rows[r]!, layout.cols[c]!))?.format,
        EXPORT_LOCALE,
      ).text,
    );
  const fields = uniqueNames(
    cols.map((c) => (extent.rows > 0 ? text(0, c).trim() : '') || `Column ${columnLetters(c)}`),
  );
  // Rows someone hid, and rows the sheet's filter hides.
  const filtered = layout.filter ? filteredOutRows(wb, sheet.id) : null;
  const records: PlanRecord[] = [];
  for (let r = 1; r < extent.rows && records.length < PLAN_RECORDS_MAX; r++) {
    const id = layout.rows[r]!;
    if (ix.hiddenRows.has(id) || filtered?.has(id)) continue;
    const values = cols.map((c) => text(r, c));
    if (values.every((v) => v.trim() === '')) continue;
    records.push({ id, n: String(r + 1), values });
  }
  // A Dropdown's options are the choices of each field its range crosses; the first rule wins.
  const choices: Record<string, PlanRecordChoice[]> = {};
  for (const rule of layout.rules ?? []) {
    if (rule.is !== 'list' || !rule.opts?.length) continue;
    const at = posRangeOf(layout, rule);
    if (!at) continue;
    cols.forEach((c, i) => {
      const field = fields[i]!;
      if (c >= at.c1 && c <= at.c2 && !choices[field]) choices[field] = choicesOf(rule.opts!);
    });
  }
  return {
    status: 'ok',
    read: { sourceName: sheet.title, tabId: sheet.tabId, fields, records, choices },
  };
}

// A card's values, in CARD_RECORD_FIELDS' order.
function cardValues(item: Item, column: string): string[] {
  const p = item.fields['priority'];
  const due = item.fields['due'];
  return [
    itemTitle(item),
    column,
    isPriority(p) ? PRIORITY_LABELS[p] : '',
    itemAssignee(item)?.name ?? '',
    itemLabels(item).join(', '),
    typeof due === 'string' ? due : '',
  ].map(recordText);
}

export async function readPlanCards(
  env: PlanEnv,
  planId: string,
  boardId: string,
): Promise<PlanRecordsResult> {
  const plan = await readPlan(env, planId);
  if (!plan) return { status: 'not_found' };
  const { tabs, reads } = plan;
  const tab = tabs.find((t) => t.id === boardId);
  const setup = tab ? boardOf(tab) : null;
  if (!tab || !setup) return { status: 'not_found' };
  const projection = projectBoard(
    setup,
    reads.items,
    {},
    reads.types,
    reads.statusNames,
    reads.isDone,
  );
  // Each card once, in board order (a card in several swimlanes is one card).
  const seen = new Set<string>();
  const records: PlanRecord[] = [];
  for (const col of projection.columns) {
    for (const lane of col.lanes) {
      for (const item of lane.items) {
        if (seen.has(item.id) || records.length >= PLAN_RECORDS_MAX) continue;
        seen.add(item.id);
        records.push({
          id: item.id,
          n: cardRefOrKey(item, reads.types),
          values: cardValues(item, col.column.name),
        });
      }
    }
  }
  const columns = [...new Set(projection.columns.map((c) => c.column.name))];
  return {
    status: 'ok',
    read: {
      sourceName: tab.name,
      tabId: tab.id,
      fields: CARD_RECORD_FIELDS,
      records,
      choices: {
        Status: choicesOf(columns.map((v) => ({ v }))),
        Priority: PRIORITIES.map((p) => ({ v: PRIORITY_LABELS[p], c: PRIORITY_COLOURS[p] })),
      },
    },
  };
}

export const readPlanRecords = (
  env: PlanEnv,
  planId: string,
  ask: PlanRecordsAsk,
): Promise<PlanRecordsResult> =>
  ask.kind === 'rows'
    ? readPlanRows(env, planId, ask.sheetId, ask.scope ?? null)
    : readPlanCards(env, planId, ask.boardId);
