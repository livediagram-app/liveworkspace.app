'use client';

// Forecast in the footer's Tools, in Organise after the corner's tools (docs/specs/026-plan/forecast.md "Where it
// lives"; liveworkspace/docs/specs/004-index/footer-tools-menu.md): offered wherever the plan's cards are loaded, to
// everyone who can see the plan, Viewers included, as it only reads. It opens inside Tools. This module is the row
// alone: the view, the model and the chart load when it is first opened.
import { lazy, Suspense, useMemo } from 'react';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideChartLine } from '@liveworkspace/icons/lucide';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { usePublishToolsItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import { usePlan } from '@/components/plan/PlanContext';

export const FORECAST_TOOL_ID = 'forecast';

const ForecastIcon = lucideGlyph(lucideChartLine, 16);
const ForecastToolView = lazy(() =>
  import('./ForecastToolView').then((m) => ({ default: m.ForecastToolView })),
);

const ITEM: ChromeToolsItem = {
  id: FORECAST_TOOL_ID,
  group: 'canvas',
  // After the corner's tools in Organise, before History.
  rank: 20,
  label: 'Forecast',
  description: 'When the open cards will likely be done.',
  icon: <ForecastIcon />,
  onSelect: () => {},
  view: () => (
    <Suspense fallback={<ToolSkeleton label="Loading Forecast" />}>
      <ForecastToolView />
    </Suspense>
  ),
};

/** The row while a plan is open, for anyone who can see it. */
export function useForecastToolsItem(hasPlan: boolean): ChromeToolsItem | null {
  return hasPlan ? ITEM : null;
}

/** Puts Forecast in Tools while the editor's canvas chrome is mounted with a plan. Renders nothing. */
export function ForecastToolsPublisher() {
  const item = useForecastToolsItem(!!usePlan());
  usePublishToolsItems(
    'forecast',
    useMemo(() => (item ? [item] : NO_ITEMS), [item]),
  );
  return null;
}

const NO_ITEMS: ChromeToolsItem[] = [];
