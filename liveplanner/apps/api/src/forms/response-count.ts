// A form's response count (docs/specs/030-forms/forms.md "The response count", Work Tracker 1912): how many of its
// responses the plan still holds, never how many it received (that is the response number, form_links.responses).
// Its cards, wherever they were moved and less those in the Trash, and for a sheet form its sheet's rows whose #
// cell holds a response number. Worked out on each read and never stored, so a delete, a move to the Trash, a
// restore or a deleted row shows at once, and a form's count from before this reads right.
import {
  FROM_FORM_FIELD,
  HEADER_SCAN_ROWS,
  sheetColumnPlan,
  type FormDefinition,
} from '@liveplanner/forms';
import { TRASH_STATUS } from '@liveplanner/items';
import { readRowTexts, readSheetHead } from '../db';
import type { PlanEnv } from '../types';

// The plan's cards a response of Form tab ?2 made (`fromForm` is `<tab id>:<number>`), outside the Trash. One read
// of the plan's items, a key lookup and two JSON reads a card.
export const HELD_CARDS_SQL = `SELECT COUNT(*) AS n FROM items
  WHERE plan_id = ?1
    AND substr(json_extract(fields, '$.${FROM_FORM_FIELD}'), 1, length(?2) + 1) = ?2 || ':'
    AND COALESCE(json_extract(fields, '$.status'), '') IS NOT '${TRASH_STATUS}'`;

// The cells of a sheet's column ?3 holding a number, on rows other than those ?4 names (the header row and any above
// it): a response's # cell. A formula (a total) or text (a preview's "Preview") is not one.
const HELD_ROWS_SQL = `SELECT COUNT(*) AS n FROM sheet_cells
  WHERE plan_id = ?1 AND sheet_id = ?2 AND col_id = ?3 AND input IS NOT NULL
    AND json_valid(input) AND json_type(input, '$.n') IN ('integer', 'real')
    AND row_id NOT IN (SELECT value FROM json_each(?4))`;

async function heldCards(env: PlanEnv, projectId: string, tabId: string): Promise<number> {
  const row = await env.PLAN_DB.prepare(HELD_CARDS_SQL)
    .bind(projectId, tabId)
    .first<{ n: number }>();
  return Number(row?.n ?? 0);
}

// The rows a sheet form's sheet holds a response in: its # column found as a response finds it (sheetColumnPlan: the
// remembered column, else the header). A sheet gone, or one with no # column yet, holds none.
async function heldRows(
  env: PlanEnv,
  projectId: string,
  form: Pick<FormDefinition, 'sections' | 'sheet'>,
): Promise<number> {
  const sheet = form.sheet;
  if (!sheet) return 0;
  const head = await readSheetHead(env, projectId, sheet.sheetId);
  if (!head || head.tabId !== sheet.tabId) return 0;
  const top = head.layout.rows.slice(0, HEADER_SCAN_ROWS);
  const plan = sheetColumnPlan({
    form,
    layout: head.layout,
    rowTexts: await readRowTexts(env, projectId, sheet.sheetId, top),
    columns: sheet.columns,
  });
  const col = plan.colOf.get('#');
  if (!col || !head.layout.cols.includes(col)) return 0;
  const above = plan.rows.slice(0, plan.headerIndex + 1);
  const row = await env.PLAN_DB.prepare(HELD_ROWS_SQL)
    .bind(projectId, sheet.sheetId, col, JSON.stringify(above))
    .first<{ n: number }>();
  return Number(row?.n ?? 0);
}

/** How many of Form tab `tabId`'s responses the plan still holds: its cards outside the Trash, and its sheet's rows. */
export async function heldResponseCount(
  env: PlanEnv,
  projectId: string,
  tabId: string,
  form: Pick<FormDefinition, 'sections' | 'sheet'> | null,
): Promise<number> {
  const [cards, rows] = await Promise.all([
    heldCards(env, projectId, tabId),
    form ? heldRows(env, projectId, form) : 0,
  ]);
  return cards + rows;
}
