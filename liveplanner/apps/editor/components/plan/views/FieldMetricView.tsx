'use client';

// A field metric (docs/specs/026-plan/plan-views.md "Field metrics"): a board's field widget read over every live
// card, as a metric reads the whole plan. It shares the field widget's measure (fieldSummaryOf over metricBoard's
// cards, so closed cards count as a board counts them) and its drawing: at its small canvas size the board header's own
// pill (FieldWidgetView), with room (a Dashboard slot) a metric tile (MetricTile) of the same figure.
import { useToday } from '@/hooks/ui/useToday';
import {
  ITEM_TYPES,
  fieldWidgetState,
  parseFieldWidget,
  type FieldWidgetKey,
} from '@liveplanner/items';
import {
  fieldMetricModel,
  fieldSummaryOf,
  fieldWidgetLabel,
  metricTier,
  type CategoryValue,
} from '@liveplanner/plan-art';
import { planBoardFontStyle } from '@/lib/plan-font';
import { accentOn } from '../plan-palette';
import { FieldWidgetArt } from '../plan-tile-art';
import { FieldWidgetView, valueColour, type FieldWidgetContext } from '../widgets/FieldWidgetView';
import { useFieldWidgets } from '../widgets/use-field-widgets';
import type { PlanViewProps } from './PlanViewView';
import { MetricTile } from './MetricTile';
import { useMetricBoard } from '../dashboard/dashboard-context';

const noop = () => {};
const NO_QUICK = {};
const NO_PHASES = new Map();

export function FieldMetricView({
  fieldKey,
  plan,
  items,
  palette,
  fontFamily,
  width,
  height,
  title,
}: PlanViewProps & {
  fieldKey: FieldWidgetKey;
  // A Dashboard slot's own name in place of the field metric's ("Total Cost Sum").
  title?: string;
}) {
  const types = plan?.types ?? ITEM_TYPES;
  const phases = plan?.statusPhases ?? NO_PHASES;
  // The cards a metric reads, made once per change of the cards for every metric slot (useMetricBoard): its Done phase is the done column a date
  // view leaves out, as a board leaves out its own.
  const board = useMetricBoard(items, phases, types);
  const now = useToday();
  // Every type's fields (a board taking every type), and a Calculated field's reader only when the field is one.
  const { everyField, read } = useFieldWidgets({
    setup: board.setup,
    items: board.items,
    types,
    widgets: [fieldKey],
    now,
  });
  const state = fieldWidgetState(fieldKey, everyField);
  const view = parseFieldWidget(fieldKey)!.view;
  const tier = metricTier(width, height);
  const loading = plan?.status === 'loading';
  const summary =
    state.state === 'ok'
      ? fieldSummaryOf(state.field, board.items, { setup: board.setup, now, read })
      : undefined;
  const label =
    title ?? (state.state === 'removed' ? 'Field' : fieldWidgetLabel(state.field, view));
  if (tier === 'pill') {
    const ctx: FieldWidgetContext = {
      fields: everyField,
      items: board.items,
      setup: board.setup,
      palette,
      now,
      read,
      canEdit: false,
      quick: NO_QUICK,
      onQuick: noop,
      canFilter: false,
      onRemove: noop,
    };
    return (
      <div
        className="absolute inset-0 flex items-center overflow-hidden rounded-xl border px-3"
        style={{
          borderColor: palette.border,
          backgroundColor: palette.surface,
          color: palette.text,
          ...planBoardFontStyle(fontFamily),
        }}
      >
        {loading ? (
          <span className="text-[12px]" style={{ color: palette.muted }}>
            Loading cards…
          </span>
        ) : (
          <FieldWidgetView id={fieldKey} ctx={ctx} />
        )}
      </div>
    );
  }
  // A category value in the colour the board's pill gives it (a Choice option's, a label's, a person's own).
  const colourOf = (v: CategoryValue, i: number) =>
    state.state === 'ok' && summary?.shape === 'category'
      ? accentOn(valueColour(summary, state.field, v.key, i, v.color), palette)
      : (v.color ?? palette.focus);
  const model =
    state.state === 'ok'
      ? fieldMetricModel(view, summary, colourOf)
      : {
          hero: '–',
          line: state.state === 'removed' ? 'This field was removed' : 'This field changed kind',
          visual: null,
        };
  return (
    <div className="absolute inset-0">
      <MetricTile
        icon={<FieldWidgetArt view={view} size={15} />}
        label={label}
        model={model}
        tier={tier}
        width={width}
        height={height}
        palette={palette}
        fontFamily={fontFamily}
        loading={loading}
        onOpenItem={plan?.openItem}
      />
    </div>
  );
}
