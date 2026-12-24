'use client';

// A board's set-up for its settings sections (PlanBoardMenuSection, PlanRowsSettings): read normalised, written as
// one element edit with its telemetry part. Null for someone who may not set the board up.
import type { ShapeElement } from '@liveplanner/project';
import { normaliseBoardSetup, type BoardRowsSetup, type PlanBoardSetup } from '@liveplanner/items';
import { usePlan } from '@/components/plan/PlanContext';
import { trackSetup } from '@/components/plan/track-board-setup';

export function useBoard(element: ShapeElement) {
  const plan = usePlan();
  const setup = normaliseBoardSetup(element.planBoard);
  if (!plan || !setup || !plan.canEdit) return null;
  const set = (next: PlanBoardSetup, part: string) => {
    plan.updateBoard(element.id, next);
    trackSetup(part);
  };
  return { setup, set };
}

// The set-up with Rows' settings changed: a key set to undefined is dropped, and no settings left drops `rows`.
export function withRows(setup: PlanBoardSetup, patch: Partial<BoardRowsSetup>): PlanBoardSetup {
  const merged: BoardRowsSetup & Record<string, unknown> = { ...setup.rows, ...patch };
  for (const k of Object.keys(merged)) if (merged[k] === undefined) delete merged[k];
  const { rows: _drop, ...rest } = setup;
  return Object.keys(merged).length ? { ...rest, rows: merged } : rest;
}
