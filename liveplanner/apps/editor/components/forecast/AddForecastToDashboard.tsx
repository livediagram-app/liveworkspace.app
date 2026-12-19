'use client';

// Add to Dashboard at the foot of Forecast (docs/specs/026-plan/forecast.md "Add to Dashboard"): for an Editor only, a
// pick of the plan's Dashboard tabs (each one not locked and with room for a row) or a new one, then the Forecast as it
// stands added as a widget, said in a toast with Open.
import { useState } from 'react';
import { Select, ToolFooter, ToolFooterButton } from '@liveworkspace/ui';
import type { ForecastSettings, ForecastWindow } from '@liveplanner/items';
import type { PlanViewRef } from '@liveplanner/project';
import { useEditorContext } from '@/app/project/[id]/EditorContext';
import { useSelectTab } from '@/app/project/[id]/useSelectTab';
import { useToast } from '@/hooks/ui/useToast';
import { dashboardsTakingRows } from '@/hooks/plan/dashboard-add-view';

const NEW = '';

// The widget's settings: the scope and question, `by` only for How Many, and the window unless it is the default.
export function forecastViewRef(
  settings: ForecastSettings,
  windowDays: ForecastWindow,
): PlanViewRef {
  const { by, ...rest } = settings;
  return {
    view: 'forecast',
    forecast: { ...rest, ...(settings.question === 'how-many' && by ? { by } : {}) },
    ...(windowDays === 90 ? {} : { rangeDays: windowDays }),
  };
}

export function AddForecastToDashboard({
  settings,
  windowDays,
}: {
  settings: ForecastSettings;
  windowDays: ForecastWindow;
}) {
  const ctx = useEditorContext();
  const selectTab = useSelectTab();
  const toast = useToast();
  const dashboards = dashboardsTakingRows(ctx.tabs);
  const [picked, setPicked] = useState<string>(dashboards[0]?.id ?? NEW);
  const target = dashboards.some((t) => t.id === picked) ? picked : NEW;
  const add = () => {
    const tabId = ctx.planTabs.addViewToDashboard(
      forecastViewRef(settings, windowDays),
      target || null,
      'Forecast',
    );
    if (!tabId) {
      toast.error('That dashboard has no room for another row.');
      return;
    }
    const name = dashboards.find((t) => t.id === tabId)?.name ?? 'Forecast';
    toast.action({
      key: 'forecast-added',
      message: `Forecast added to ${name}`,
      actions: [{ label: 'Open', ariaLabel: `Open ${name}`, onSelect: () => selectTab(tabId) }],
    });
  };
  return (
    <ToolFooter>
      <div className="flex items-center gap-2">
        <Select
          className="min-w-0 flex-1"
          selectClassName="w-full"
          value={target}
          onChange={(e) => setPicked(e.target.value)}
          aria-label="Dashboard to add the forecast to"
        >
          {dashboards.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
          <option value={NEW}>New Dashboard Tab</option>
        </Select>
        <ToolFooterButton className="!w-auto shrink-0" onClick={add}>
          Add to Dashboard
        </ToolFooterButton>
      </div>
    </ToolFooter>
  );
}
