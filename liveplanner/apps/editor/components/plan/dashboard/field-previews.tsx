'use client';

// Add to Slot's **Fields** (docs/specs/026-plan/plan-tabs.md "Field metric"): a card per custom field some card holds a
// value for, each drawn as its tile with the plan's real figure (the field metric's own model), in the slot
// pictures' style (slot-previews.tsx Frame). Decorative: the card's name says what it is.
import { useMemo } from 'react';
import { useToday } from '@/hooks/ui/useToday';
import {
  fieldWidgetKey,
  metricBoard,
  planFields,
  viewsOfField,
  type FieldWidgetKey,
  type FieldWidgetView,
  type Item,
  type ItemTypeDef,
  type StatusPhase,
} from '@liveplanner/items';
import {
  fieldFills,
  fieldMetricModel,
  fieldSummaryOf,
  fieldWidgetLabel,
  type MetricModel,
} from '@liveplanner/plan-art';
import type { PaletteTileDef } from '@/components/palette/palette-tile-defs';
import type { PlanPalette } from '../plan-palette';
import { FieldWidgetArt } from '../plan-tile-art';
import { Frame } from './slot-previews';

// One field's choice: the field metric it places (its first view, Sum for a Number or Currency), its name, and the
// tile it will be.
export type FieldChoice = {
  key: FieldWidgetKey;
  view: FieldWidgetView;
  label: string;
  model: MetricModel;
};

// Every custom field of the plan's card types a widget reads and some live card holds a value for, in the types'
// order, each with its first view's figure over every live card. One pass over the cards for the fills, and one per
// field for its summary (kept per list of cards, field-widget-stats.ts).
export function fieldChoicesOf(
  items: Iterable<Item>,
  phases: ReadonlyMap<string, StatusPhase>,
  types: readonly ItemTypeDef[],
  now: Date,
): FieldChoice[] {
  const fields = planFields(types);
  if (fields.length === 0) return [];
  const board = metricBoard(items, phases, types);
  const fills = fieldFills(fields, board.items);
  const out: FieldChoice[] = [];
  for (const field of fields) {
    if (!fills.get(field.def.id)?.filled) continue;
    const view = viewsOfField(field.def)[0]!;
    const summary = fieldSummaryOf(field, board.items, { setup: board.setup, now });
    out.push({
      key: fieldWidgetKey(field.def.id, view),
      view,
      label: fieldWidgetLabel(field, view),
      model: fieldMetricModel(view, summary),
    });
  }
  return out;
}

export function useFieldChoices(
  items: ReadonlyMap<string, Item> | undefined,
  phases: ReadonlyMap<string, StatusPhase> | undefined,
  types: readonly ItemTypeDef[] | undefined,
): FieldChoice[] {
  // The day the figures are read on, moving on at midnight (useToday).
  const now = useToday();
  return useMemo(
    () => (items && phases && types ? fieldChoicesOf(items.values(), phases, types, now) : []),
    [items, phases, types, now],
  );
}

// The palette tile a choice stands for: the plan view action with the field metric's id, as a metric's tile has.
export function fieldChoiceTile(c: FieldChoice): PaletteTileDef {
  return {
    id: `dashboard-field:${c.key}`,
    section: 'plan-metrics',
    label: `Add ${c.label}`,
    caption: c.label,
    description: `A metric over every card in the plan: ${c.label}.`,
    noTint: true,
    action: { type: 'shape', kind: 'plan-view', plan: c.key },
    icon: <FieldWidgetArt view={c.view} size={18} />,
  };
}

// A field metric drawn small as its tile: its view's glyph and name, the figure and its unit, the line under it.
export function FieldMetricPreview({
  view,
  label,
  model,
  palette,
}: {
  view: FieldWidgetView;
  label: string;
  model: Pick<MetricModel, 'hero' | 'unit' | 'line' | 'tone'>;
  palette: PlanPalette;
}) {
  return (
    <Frame palette={palette}>
      <span className="flex min-w-0 items-center gap-1" style={{ color: palette.muted }}>
        <span
          className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded"
          style={{ backgroundColor: palette.column, color: palette.focus }}
        >
          <FieldWidgetArt view={view} size={9} />
        </span>
        <span className="truncate text-[7px] font-semibold uppercase tracking-wider">{label}</span>
      </span>
      <span className="flex min-w-0 items-baseline gap-1">
        <span
          className="truncate text-[20px] font-semibold leading-none tabular-nums"
          style={{ color: model.tone ?? palette.text }}
        >
          {model.hero}
        </span>
        {model.unit ? (
          <span className="truncate text-[8px]" style={{ color: palette.muted }}>
            {model.unit}
          </span>
        ) : null}
      </span>
      <span className="mt-auto truncate text-[8px]" style={{ color: palette.muted }}>
        {model.line}
      </span>
    </Frame>
  );
}
