'use client';

// What a Dashboard's rows and slots read (docs/specs/026-plan/plan-tabs.md "Dashboard tab"), handed down once by
// DashboardPage rather than through every row.
import { createContext, useContext, useMemo } from 'react';
import type { DashboardLayout, Element, Tab } from '@liveplanner/project';
import { metricBoard, type Item, type ItemTypeDef, type StatusPhase } from '@liveplanner/items';
import type { PlanTabActions } from '@/hooks/plan/usePlanTabActions';
import type { FitGuard } from './useFitGuard';

export type DashboardContextValue = {
  // The project's tabs (a Board or Sheet slot draws one of them), and the dashboard tab's elements by id.
  tabs: readonly Tab[];
  elements: ReadonlyMap<string, Element>;
  // An Editor reshapes the dashboard; anyone else only looks and opens.
  canEdit: boolean;
  actions: PlanTabActions;
  openTab: (tabId: string) => void;
  // Where a shown tab's content is (arrived, failed, on its way), and a fetch again for one that failed.
  tabStatus: (tabId: string) => 'loaded' | 'failed' | 'loading';
  retryTab: (tabId: string) => void;
  // The bodies a warm open kept of the tabs the slots show (docs/specs/006-project/offline-mode.md "Warm open of a
  // cloud project"): a slot whose tab has not loaded yet draws its own, not worked on.
  standIns?: readonly Tab[] | undefined;
  // Fetch every tab's content not yet here (a figure from a Sheet choosing among all the project's Sheets); the
  // tabs that fail are marked failed (tabStatus), so calling it again is the Retry.
  loadAllTabs?: (() => void) | undefined;
  deleteTab?: (tabId: string) => void;
  releaseSheets?: (sheetIds: readonly string[]) => boolean;
  // A slot's grip pressed: the page carries the slot with the pointer to where it is let go (DashboardPage).
  beginMove?:
    | ((slotId: string, e: { clientX: number; clientY: number; pointerId: number }) => void)
    | undefined;
  // The dashboard's layout (moving a slot from the keyboard finds its neighbour in it).
  layout?: DashboardLayout;
  // What each slot's content needs, and whether a change keeps it looking good (useFitGuard).
  fit?: FitGuard;
  // The slot being moved, drawn faded where it was.
  movingSlotId?: string | null;
  // The board every metric and field metric slot reads, made once per change of the cards (createMetricBoards).
  metricBoards?: MetricBoards;
};

type MetricBoard = ReturnType<typeof metricBoard>;
export type MetricBoards = (
  items: ReadonlyMap<string, Item>,
  phases: ReadonlyMap<string, StatusPhase>,
  types: readonly ItemTypeDef[],
) => MetricBoard;

// One metricBoard per list of cards, shared by a Dashboard's metric and field metric slots: every slot reading the
// same cards (the plan's, or a metric's narrowed list) with the same phases and types gets the board the first one
// made, so a change of the cards builds it once rather than once per slot. Kept per cards map, weakly, so a map the
// plan has moved on from is dropped with its board. `build` is metricBoard, a test's counter in its place.
export function createMetricBoards(
  build: (
    items: Iterable<Item>,
    phases: ReadonlyMap<string, StatusPhase>,
    types: readonly ItemTypeDef[],
  ) => MetricBoard = metricBoard,
): MetricBoards {
  const kept = new WeakMap<
    ReadonlyMap<string, Item>,
    { phases: ReadonlyMap<string, StatusPhase>; types: readonly ItemTypeDef[]; board: MetricBoard }
  >();
  return (items, phases, types) => {
    const hit = kept.get(items);
    if (hit && hit.phases === phases && hit.types === types) return hit.board;
    const board = build(items.values(), phases, types);
    kept.set(items, { phases, types, board });
    return board;
  };
}

// The board a metric reads (plan-views.md "Metrics"): the Dashboard's shared one in a slot, else its own.
export function useMetricBoard(
  items: ReadonlyMap<string, Item>,
  phases: ReadonlyMap<string, StatusPhase>,
  types: readonly ItemTypeDef[],
): MetricBoard {
  const shared = useContext(DashboardContext)?.metricBoards;
  return useMemo(
    () => (shared ? shared(items, phases, types) : metricBoard(items.values(), phases, types)),
    [shared, items, phases, types],
  );
}

export const DashboardContext = createContext<DashboardContextValue | null>(null);

// Whether this is drawn on a Dashboard tab (in a slot, or maximised from one): a board there is simplified
// (docs/specs/026-plan/plan-tabs.md "A board in a slot is simplified").
export function useInDashboard(): boolean {
  return useContext(DashboardContext) !== null;
}

export function useDashboard(): DashboardContextValue {
  const v = useContext(DashboardContext);
  if (!v) throw new Error('useDashboard outside DashboardPage');
  return v;
}

// Where the project's tabs are, together: all arrived, some still on their way, or settled with some failed.
export type TabsState = 'loaded' | 'loading' | 'failed';

export function tabsStateOf(
  tabs: readonly { id: string }[],
  tabStatus: DashboardContextValue['tabStatus'],
): TabsState {
  let failed = false;
  for (const t of tabs) {
    const s = tabStatus(t.id);
    if (s === 'loading') return 'loading';
    if (s === 'failed') failed = true;
  }
  return failed ? 'failed' : 'loaded';
}
