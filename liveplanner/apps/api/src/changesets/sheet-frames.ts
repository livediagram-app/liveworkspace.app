// Sheets that name no sheet (docs/specs/029-sheets/sheet-store.md "A Sheet element always names its sheet"; blueprint
// edit-operations.md "Sheets that name no sheet"): a changeset that adds a Sheet, or points one at another sheet, is
// refused when the plan does not hold that sheet, so an orphan frame is never stored. The plan's sheets are read only
// when the changeset brings such a Sheet, so every other write costs nothing.
import { newSheetFrames, unboundSheetIssue } from '@liveplanner/edit-operations';
import type { Element } from '@liveplanner/project';
import type { PlanEnv } from '../types';

// Which of `ids` the project's sheet store holds.
async function heldSheetIds(
  env: PlanEnv,
  projectId: string,
  ids: readonly string[],
): Promise<Set<string>> {
  const rows = await env.PLAN_DB.prepare(
    'SELECT id FROM sheets WHERE plan_id = ?1 AND id IN (SELECT value FROM json_each(?2))',
  )
    .bind(projectId, JSON.stringify(ids))
    .all<{ id: string }>();
  return new Set(rows.results.map((r) => r.id));
}

// Why the next tab cannot be written for a Sheet naming no sheet of the plan, or null.
export async function unboundSheetFrameIssue(
  env: PlanEnv,
  projectId: string,
  next: readonly Element[],
  previous: readonly Element[],
): Promise<string | null> {
  const frames = newSheetFrames(next, previous);
  if (frames.length === 0) return null;
  const held = await heldSheetIds(env, projectId, [...new Set(frames.map((f) => f.sheetId))]);
  return unboundSheetIssue(frames, held);
}
