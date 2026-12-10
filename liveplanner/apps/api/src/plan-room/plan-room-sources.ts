// What other apps read from this plan, each on a grant the internal door checked: a chart's Sheets and ranges
// (liveworkspace/docs/specs/004-index/sheet-sources.md), a chart's or table's card counts (live-data.md) and a diagram
// shape's rows or cards (plan-records.md). Each read that asks for it leaves a watch for the item that asked, so the
// plan tells it when that Sheet, or the plan's cards, change (sheet-watchers.ts).
import type {
  PlanDataListResult,
  PlanDataResult,
  PlanRecordsResult,
  SheetListResult,
  SheetRangeResult,
} from '@liveworkspace/index-app';
import {
  PLAN_DATA_CARDS,
  type PlanDataAsk,
  type PlanRecordsAsk,
  type SheetRangeAsk,
} from '@liveworkspace/index-client';
import type { PlanRoom } from './plan-room';
import { listPlanSheets, readPlanSheetRange } from './sheet-source';
import { listPlanData, readPlanData } from './plan-data-source';
import { readPlanRecords } from './plan-records-source';

export type { PlanDataAsk, PlanRecordsAsk, SheetRangeAsk };

export async function listSheets(room: PlanRoom, planId: string): Promise<SheetListResult> {
  if (room.holdsNothing()) return { status: 'not_found' };
  room.bindPlan(planId);
  return listPlanSheets(room.requireEnv(), planId);
}

export async function readSheetRange(
  room: PlanRoom,
  planId: string,
  ask: SheetRangeAsk,
  watcher: string | null,
): Promise<SheetRangeResult> {
  if (room.holdsNothing()) return { status: 'not_found' };
  room.bindPlan(planId);
  const result = await readPlanSheetRange(room.requireEnv(), planId, ask);
  if (result.status === 'ok' && watcher) room.sheetWatches.watch(planId, ask.sheetId, watcher);
  return result;
}

// A chart or table in another app counting this plan's cards (liveworkspace/docs/specs/004-index/live-data.md): the
// plan's boards, metrics and filter values for a picker, and one board's counts or one metric's rows, with a watch on
// the plan's cards for the item that asked (plan-data-source.ts).
export async function planDataList(room: PlanRoom, planId: string): Promise<PlanDataListResult> {
  if (room.holdsNothing()) return { status: 'not_found' };
  room.bindPlan(planId);
  return listPlanData(room.requireEnv(), planId);
}

export async function planData(
  room: PlanRoom,
  planId: string,
  ask: PlanDataAsk,
  watcher: string | null,
): Promise<PlanDataResult> {
  if (room.holdsNothing()) return { status: 'not_found' };
  room.bindPlan(planId);
  const result = await readPlanData(room.requireEnv(), planId, ask);
  if (result.status === 'ok' && watcher) room.sheetWatches.watch(planId, PLAN_DATA_CARDS, watcher);
  return result;
}

// A shape in another app following one of this plan's Sheet rows or Board cards (liveworkspace/docs/specs/004-index/
// plan-records.md): the Sheet's rows or the Board's cards, with a watch on that Sheet, or on the plan's cards, for the
// item that asked (plan-records-source.ts).
export async function planRecords(
  room: PlanRoom,
  planId: string,
  ask: PlanRecordsAsk,
  watcher: string | null,
): Promise<PlanRecordsResult> {
  if (room.holdsNothing()) return { status: 'not_found' };
  room.bindPlan(planId);
  const result = await readPlanRecords(room.requireEnv(), planId, ask);
  if (result.status === 'ok' && watcher)
    room.sheetWatches.watch(planId, ask.kind === 'rows' ? ask.sheetId : PLAN_DATA_CARDS, watcher);
  return result;
}
