'use client';

// Right-click context menu for the editor, lifted out of
// editor-page.tsx. Renders one of two menus depending on what was
// clicked: a single-element menu (link / layer order / note /
// comment) or a whole-selection 'multi' menu. The canvas (empty-space)
// right-click opens the tab menu with its canvas sections folded in,
// rendered by the TabBar — not here. Duplicate lives in the selection
// toolbar (SelectionPopover), not here.
//
// Purely presentational: every action is a callback prop, and each
// item closes the menu after firing (the close-then-act pattern the
// inline version used). The page owns the open/closed state + the
// handlers; this component only decides which items to show.

import dynamic from 'next/dynamic';
import {
  elementKindLabel,
  LINE_DEFAULT_SERIES,
  chartRamp,
  chartTypeOf,
  PIE_DEFAULT_SLICES,
  type PieSlice,
} from '@liveplanner/project';
import { ToolsMenuGlyph } from '@liveworkspace/workbench/components/palette/context-menu-icons';
import {
  MenuAccordionSection,
  MenuGroupSeparator,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { AnimationSections } from '@/components/palette/AnimationSections';
import { useCoversCanvas } from '@/hooks/plan/plan-cover-store';
import { MenuToolsSection } from '@liveworkspace/workbench/components/primitives/MenuToolsSection';
import { LegendTextSize } from '@/components/palette/TypographySections';
import { PickerMenuSection, SessionMenuSection } from '@/components/palette/BehaviourMenuSections';

import { LegendPositionTiles } from '@/components/palette/context-menu-tiles';
import { ChartAxisRows } from '@liveworkspace/workbench/components/palette/ChartAxisRows';
import { MenuToggleRow } from '@/components/palette/context-menu-input-rows';

import { ChartTypeTiles } from '@liveworkspace/workbench/components/palette/ChartTypeTiles';
import { DataMenuGlyph } from '@liveworkspace/workbench/components/palette/context-menu-data-parts';
import {
  ChartMenuGlyph,
  LineDataSummary,
  LinkedChartData,
  PieDataSummary,
} from '@/components/palette/context-menu-rows';
import type { EditorContextMenuProps } from './EditorContextMenu.types';
import { useContextMenuScaffold } from '@liveworkspace/workbench/components/palette/useContextMenuScaffold';

// Plan's UI loads only when it is drawn (docs/specs/026-plan/plan-mode.md "Cost"), so a project without
// Plan pays nothing for it.
const PlanBoardMenuSections = dynamic(
  () => import('./PlanBoardMenuSection').then((m) => m.PlanBoardMenuSections),
  { ssr: false },
);

// A Sheet's settings flyout (docs/specs/029-sheets/sheet.md "Sheet Settings"), loaded with the sheet chunk.
const SheetMenuSection = dynamic(
  () => import('@/components/sheets/SheetMenuSection').then((m) => m.SheetMenuSection),
  { ssr: false },
);

// A Plan card's Card flyout (docs/specs/026-plan/plan-board.md "The Plan card"), loaded with the rest of Plan.
const PlanCardMenuSection = dynamic(
  () => import('./PlanCardMenuSection').then((m) => m.PlanCardMenuSection),
  { ssr: false },
);
// A Gantt chart's View flyout (docs/specs/026-plan/plan-views.md "Swimlanes"), loaded with the rest of Plan.
const PlanViewMenuSection = dynamic(
  () => import('./PlanViewMenuSection').then((m) => m.PlanViewMenuSection),
  { ssr: false },
);

type Scaffold = ReturnType<typeof useContextMenuScaffold>;

// The element menu's data-shape sections: the Plan kinds' own flyouts, the session tools, and
// the Pie / Bar / Line chart Data + Chart + Animation controls. Split out of
// ElementAppearanceSections; the type flags are passed in (the parent already
// derives them) and the shape narrowing is re-derived off target.
type ElementDataSectionsProps = {
  props: EditorContextMenuProps;
  target: EditorContextMenuProps['elements'][number];
  isChart: boolean;
  isLine: boolean;
  isSessionButton: boolean;
  isPicker: boolean;
  sectionProps: Scaffold['sectionProps'];
  flyoutProps: Scaffold['flyoutProps'];
  // The menu, or the element's settings dialog (the sections alone, laid open).
  surface?: 'menu' | 'dialog';
};

// Row editors re-seed their draft when handed a different array, so the fallbacks for an element
// without rows are one stable array each rather than a fresh one per render (which reset the draft).
const DEFAULT_PIE_ROWS: PieSlice[] = PIE_DEFAULT_SLICES.map((s) => ({ ...s }));

export function ElementDataSections({
  props,
  target,
  isChart,
  isLine,
  isSessionButton,
  isPicker,
  sectionProps: menuSectionProps,
  flyoutProps,
  surface = 'menu',
}: ElementDataSectionsProps) {
  // In the element's settings dialog every section lies open: there is room, and nothing to fold away.
  const sectionProps: typeof menuSectionProps =
    surface === 'dialog'
      ? () => ({ open: true, onToggle: () => {}, flush: true })
      : menuSectionProps;
  const shapeTarget = target.type === 'shape' ? target : null;
  const covering = useCoversCanvas(target.id);
  // What an uncoloured slice / series shows as, so the swatches in the data
  // rows match the chart: the ladder the canvas draws with (chartRamp, docs/specs/009-elements/pie-chart.md).
  const chartFallbackPalette = chartRamp(shapeTarget?.chartPalette, props.chartThemeRamp);
  // The Tools flyout (docs/specs/008-canvas/canvas-and-palette.md): the chart Data + Chart sections and the
  // session tools' settings fold behind one "Tools" row, the same side-flyout pattern as Style and Text, so a data
  // element's menu doesn't grow a band of bespoke rows. Animation stays top-level (every boxed element has it).
  const showTools = isChart || isSessionButton || isPicker;
  return (
    <>
      {/* A Plan board's own settings (docs/specs/026-plan/plan-board.md "The board set-up"): its own
          flyout, ahead of Tools, as every board-wide choice lives here. */}
      {shapeTarget?.shape === 'plan-board' ? (
        <>
          <PlanBoardMenuSections
            element={shapeTarget}
            flyoutProps={flyoutProps}
            onClose={props.onClose}
          />
        </>
      ) : null}
      {/* A Sheet's settings: the cog's sections, as a board's Board flyout. */}
      {shapeTarget?.shape === 'plan-sheet' ? (
        <SheetMenuSection element={shapeTarget} flyoutProps={flyoutProps} onClose={props.onClose} />
      ) : null}
      {shapeTarget?.shape === 'plan-card' && shapeTarget.planCard ? (
        <PlanCardMenuSection
          element={shapeTarget}
          flyoutProps={flyoutProps('plan-card')}
          sectionProps={sectionProps}
        />
      ) : null}
      {shapeTarget?.shape === 'plan-view' && shapeTarget.planView ? (
        <PlanViewMenuSection
          element={shapeTarget}
          flyoutProps={flyoutProps('plan-view')}
          sectionProps={sectionProps}
        />
      ) : null}
      {surface === 'dialog' ? null : (
        <>
          {/* Animation sits straight under Appearance, on every element (owner, 2026-11-23); what is the element's
          own (its Tools, or the one row that opens its dialog) follows under a rule, as a table's Table row does. */}
          {/* Animation (docs/specs/008-canvas/canvas-and-palette.md "Animated elements"): the element's own animation category (an icon's, a chart's, an
            arrow's). None while it covers the canvas (maximised, or Fill Tab): it does not animate there. */}
          {covering ? null : (
            <AnimationSections
              elements={[target]}
              keyPrefix=""
              sectionProps={sectionProps}
              flyoutProps={flyoutProps}
              handlers={props}
            />
          )}
          {showTools ? <MenuGroupSeparator /> : null}
        </>
      )}
      {showTools ? (
        <MenuToolsSection
          title={elementKindLabel(target)}
          icon={<ToolsMenuGlyph />}
          onOpen={props.onOpenTools}
          inline={surface === 'dialog'}
        >
          {/* Chart Type (docs/specs/009-elements/pie-chart.md "Chart types"): first, as how the chart draws comes
              before what it draws. */}
          {isChart ? (
            <MenuAccordionSection
              title="Chart Type"
              icon={<ChartMenuGlyph />}
              {...sectionProps('chart-type')}
            >
              <ChartTypeTiles
                current={shapeTarget ? chartTypeOf(shapeTarget) : null}
                onSet={props.onSetChartType}
              />
            </MenuAccordionSection>
          ) : null}
          {/* Data (docs/specs/009-elements/pie-chart.md) — the chart's data. Pie / bar edit a single row of
            label+value inline; the line chart's 2-D grid is too wide for the
            menu, so it summarises the series + opens a modal to edit. */}
          {isChart ? (
            <MenuAccordionSection
              title="Data"
              icon={<DataMenuGlyph />}
              {...sectionProps('pie-data')}
            >
              {shapeTarget?.chartSource ? (
                <LinkedChartData onUnlink={props.onUnlinkChart} />
              ) : isLine ? (
                <LineDataSummary
                  palette={chartFallbackPalette}
                  series={
                    shapeTarget?.lineSeries ??
                    LINE_DEFAULT_SERIES.map((s) => ({ ...s, values: [...s.values] }))
                  }
                  onEdit={() => target.type === 'shape' && props.onEditLineData(target.id)}
                />
              ) : (
                <PieDataSummary
                  palette={chartFallbackPalette}
                  slices={shapeTarget?.pieSlices ?? DEFAULT_PIE_ROWS}
                  onEdit={
                    props.onEditRows
                      ? () => shapeTarget && props.onEditRows?.(shapeTarget.id, 'slices')
                      : undefined
                  }
                />
              )}
            </MenuAccordionSection>
          ) : null}
          {/* Session button (docs/specs/012-collaboration/session-button.md) — which tool a press starts, and its
            one setting. See BehaviourMenuSections. */}
          {isSessionButton && shapeTarget && props.onSetSession ? (
            <SessionMenuSection
              element={shapeTarget}
              onSetSession={props.onSetSession}
              sectionProps={sectionProps('session')}
            />
          ) : null}
          {/* Picker (docs/specs/012-collaboration/picker.md) — where it draws candidates from. */}
          {isPicker && shapeTarget ? (
            <PickerMenuSection
              element={shapeTarget}
              onSetPickerSource={props.onSetPickerSource}
              onSetPickerOptions={props.onSetPickerOptions}
              onSetPickerRemoveDrawn={props.onSetPickerRemoveDrawn}
              sectionProps={sectionProps('picker')}
            />
          ) : null}
          {/* Chart (docs/specs/009-elements/pie-chart.md) — display options. Legend placement: Off + 4 sides. */}
          {isChart ? (
            <MenuAccordionSection
              title="Chart"
              icon={<ChartMenuGlyph />}
              {...sectionProps('chart')}
            >
              <p className="px-3 pt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Legend
              </p>
              <LegendPositionTiles
                position={shapeTarget?.chartLegendPosition ?? 'bottom'}
                show={shapeTarget?.chartLegend !== false}
                onSetOff={() => props.onSetChartLegend(false)}
                onSetPosition={props.onSetChartLegendPosition}
              />
              {shapeTarget?.chartLegend !== false ? (
                <LegendTextSize
                  current={shapeTarget?.textSize ?? 'md'}
                  onSet={props.onSetTextSize}
                  onPreview={props.onPreviewTextSize}
                  onPreviewEnd={props.onPreviewStyleEnd}
                />
              ) : null}
              <MenuToggleRow
                label="Show Values"
                description="Each mark's number on the chart"
                checked={shapeTarget?.chartValues === true}
                onToggle={() => props.onSetChartValues(shapeTarget?.chartValues !== true)}
              />
              {/* A pie has no value axis. */}
              {shapeTarget?.shape !== 'pie-chart' ? (
                <ChartAxisRows
                  axis={shapeTarget?.chartAxis === true}
                  series={isLine ? (shapeTarget?.lineSeries ?? LINE_DEFAULT_SERIES) : null}
                  palette={chartFallbackPalette}
                  onSetAxis={props.onSetChartAxis}
                  onSetRightAxis={props.onSetChartRightAxis}
                />
              ) : null}
            </MenuAccordionSection>
          ) : null}
        </MenuToolsSection>
      ) : null}
      {/* Colours — text / background / border swatches. Boxed elements that
            support colours (excludes images). Icons included: Text tints a
            line-art glyph, Background / Border paint the icon's box. Pie charts
            colour per-slice via their Data category, so they're excluded. */}
    </>
  );
}
