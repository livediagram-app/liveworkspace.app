// A plan's word for where a card is (the boards' column names, and the plan-wide done columns): what Send to Plan's
// chips (sent-cards.ts) and a cross-plan link's card brief (routes/card-briefs-route.ts) say of a card. Read once
// per call from the plan's tabs, never from its people.
import { doneStatusesOf, planOutline } from '@liveplanner/items';
import { planTabs } from '../routes/plan-route';
import type { PlanEnv } from '../types';
import { readPlanOutline } from './plan-content';

export type CardPlaces = {
  columnOf: (status: string | undefined) => string;
  isDone: (status: string | undefined) => boolean;
};

export async function readCardPlaces(env: PlanEnv, planId: string): Promise<CardPlaces> {
  const [head, tabs] = await Promise.all([
    readPlanOutline(env, planId),
    planTabs({ env }, planId, null),
  ]);
  const boards = planOutline(tabs, head.itemTypes).boards;
  const names = new Map<string, string>();
  for (const board of boards)
    for (const c of board.columns) if (!names.has(c.status)) names.set(c.status, c.name);
  return {
    columnOf: (status) => (status !== undefined ? (names.get(status) ?? '') : ''),
    isDone: doneStatusesOf(boards),
  };
}
