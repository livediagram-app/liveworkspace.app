'use client';

// A forecast's whole answer (docs/specs/026-plan/forecast.md; blueprint forecast.md F3): the scope from the plan's
// cards and boards, the history from the plan's flow read, and the seeded runs. The tool and its Dashboard widget both
// read it, so they say the same thing for the same settings.
import { useMemo } from 'react';
import {
  boardSetupsOfTab,
  finishedStatuses,
  forecastBoards,
  forecastHistory,
  forecastScope,
  forecastWeeksBetween,
  resolveBoardFilter,
  todayNumber,
  type ForecastAnswer,
  type ForecastBoard,
  type ForecastHistory,
  type ForecastSettings,
  type ForecastWindow,
  dayNumber,
} from '@liveplanner/items';
import type { Tab } from '@liveplanner/project';
import { DUE_SOON_DAYS } from '@liveplanner/plan-art';
import { usePlanFlow } from '@/hooks/plan/usePlanFlow';
import { flowVersionOf } from '@/hooks/plan/plan-flow-store';
import { useToday } from '@/hooks/ui/useToday';
import type { PlanContextValue } from '@/components/plan/PlanContext';
import { useForecastRun } from './useForecastRun';

export type ForecastState =
  // Outside a plan (an export, a share view without cards).
  | { status: 'none' }
  | { status: 'offline' }
  | { status: 'error'; retry: () => void }
  | { status: 'loading' }
  | { status: 'missing'; what: 'board' | 'project' }
  // Nothing open in scope.
  | { status: 'done'; open: 0 }
  | { status: 'thin'; open: number; had: number }
  // How Many asked about a day under a week away.
  | { status: 'too-soon'; open: number }
  | { status: 'running'; open: number; history: ForecastHistory }
  | {
      status: 'ready';
      open: number;
      history: ForecastHistory;
      answer: ForecastAnswer;
      todayDay: number;
    };

const NO_TABS: readonly Tab[] = [];

// Every board in the plan a forecast can cover, the open tab's first.
export function useForecastBoards(
  tabs: readonly Tab[] | undefined,
  activeTabId?: string,
): ForecastBoard[] {
  const all = tabs ?? NO_TABS;
  return useMemo(() => {
    const ordered = activeTabId
      ? [...all.filter((t) => t.id === activeTabId), ...all.filter((t) => t.id !== activeTabId)]
      : all;
    return forecastBoards(ordered.flatMap((t) => boardSetupsOfTab(t.elements)));
  }, [all, activeTabId]);
}

export function useForecast({
  plan,
  boards,
  settings,
  windowDays,
}: {
  plan: PlanContextValue | undefined;
  boards: readonly ForecastBoard[];
  settings: ForecastSettings;
  windowDays: ForecastWindow;
}): ForecastState {
  const today = useToday();
  const todayDay = todayNumber(today);
  const items = plan?.items;
  const types = plan?.types;
  const phases = plan?.statusPhases;
  const me = plan?.self?.id ?? null;
  const statusNames = plan?.statusNames;
  const flow = usePlanFlow(plan?.itemsScope, windowDays, flowVersionOf(items));
  const board =
    settings.scope === 'project' ? undefined : boards.find((b) => b.elementId === settings.board);
  // The board's filter, resolved for this viewer today (board-widgets.md "The board's filter").
  const filter = settings.scope === 'filter' ? board?.setup.filter : undefined;
  const boardSetup = board?.setup;
  const quick = useMemo(
    () =>
      filter && boardSetup
        ? resolveBoardFilter(filter, {
            mine: me,
            today: todayDay,
            soonDays: DUE_SOON_DAYS,
            finished: finishedStatuses(boardSetup),
          })
        : undefined,
    [filter, boardSetup, me, todayDay],
  );
  const scope = useMemo(
    () =>
      items && types && phases
        ? forecastScope({
            scope: settings.scope,
            board: settings.board,
            project: settings.project,
            boards,
            items,
            types,
            phases,
            quick,
            ...(statusNames ? { statusNames } : {}),
          })
        : null,
    [
      items,
      types,
      phases,
      settings.scope,
      settings.board,
      settings.project,
      boards,
      quick,
      statusNames,
    ],
  );
  const data = flow.data;
  const history = useMemo(
    () =>
      data && phases && scope
        ? forecastHistory(data.cards, phases, data.toDay, windowDays, scope.types)
        : null,
    [data, phases, scope, windowDays],
  );
  const byDay =
    settings.question === 'how-many' && settings.by ? dayNumber(settings.by) : undefined;
  const weeks = byDay === undefined ? 0 : forecastWeeksBetween(todayDay, byDay);
  const runnable = !!(scope && history?.enough && scope.open > 0 && !scope.missing);
  const howMany = settings.question === 'how-many';
  const samplesKey = history?.samples.join(',');
  const input = useMemo(
    () =>
      runnable && history && scope && (!howMany || weeks > 0)
        ? {
            samples: history.samples,
            remaining: scope.open,
            question: settings.question ?? 'when',
            weeks,
          }
        : null,
    // The samples by value: a fresh read of the same history runs nothing again.
    // oxlint-disable-next-line react/exhaustive-deps -- `samplesKey` stands for `history.samples`
    [runnable, samplesKey, scope?.open, settings.question, weeks, howMany],
  );
  const answer = useForecastRun(input);

  if (!plan || flow.status === 'none') return { status: 'none' };
  if (flow.status === 'offline') return { status: 'offline' };
  if (flow.status === 'error' && !data) return { status: 'error', retry: flow.retry };
  if (plan.status === 'loading' || !scope) return { status: 'loading' };
  if (scope.missing) return { status: 'missing', what: scope.missing };
  if (scope.open === 0) return { status: 'done', open: 0 };
  if (!history) return { status: 'loading' };
  if (!history.enough) return { status: 'thin', open: scope.open, had: history.weeksWithFinishes };
  if (howMany && weeks === 0) return { status: 'too-soon', open: scope.open };
  if (!answer) return { status: 'running', open: scope.open, history };
  return { status: 'ready', open: scope.open, history, answer, todayDay };
}
