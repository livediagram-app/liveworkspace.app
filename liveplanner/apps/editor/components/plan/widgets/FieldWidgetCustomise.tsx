'use client';

// A field widget's Customise (docs/specs/026-plan/board-widgets.md "The widget menu"): a popover hung from the widget,
// **Customise <name>**, holding **Show As**, the field's views as one option list, the widget's own marked. Picking one
// changes the widget to it in place; a view of the field the board already holds is listed turned off.
import {
  FIELD_WIDGET_VIEW_INFO,
  fieldWidgetKey,
  parseFieldWidget,
  viewsOfField,
  type BoardField,
  type BoardWidgetId,
  type FieldWidgetKey,
  type FieldWidgetView,
} from '@liveplanner/items';
import { AnchoredPopover } from '@liveworkspace/workbench/components/primitives/AnchoredPopover';
import { OptionRows } from '../OptionRows';
import { FieldWidgetArt } from '../plan-tile-art';

const POPOVER_PX = 280;
export const VIEW_ON_BOARD = 'On the board already';

// The views a widget's Customise offers: its field's, when the field is still the board's and offers more than one.
// Null for a widget with nothing to customise (every built-in, a field gone or changed kind, a single-view field).
export function customisableViews(
  id: BoardWidgetId,
  fields: readonly BoardField[] | undefined,
): { field: BoardField; view: FieldWidgetView; views: readonly FieldWidgetView[] } | null {
  const parsed = parseFieldWidget(id);
  if (!parsed) return null;
  const field = fields?.find((f) => f.def.id === parsed.fieldId);
  if (!field) return null;
  const views = viewsOfField(field.def);
  if (views.length < 2 || !views.includes(parsed.view)) return null;
  return { field, view: parsed.view, views };
}

export function FieldWidgetCustomise({
  anchor,
  id,
  name,
  field,
  views,
  widgets,
  onPick,
  onClose,
}: {
  anchor: HTMLElement;
  id: FieldWidgetKey;
  // The widget's name ("Budget Sum").
  name: string;
  field: BoardField;
  views: readonly FieldWidgetView[];
  // The board's widgets, for the views it already holds.
  widgets: readonly BoardWidgetId[];
  onPick: (next: FieldWidgetKey) => void;
  onClose: () => void;
}) {
  const view = parseFieldWidget(id)?.view ?? null;
  const title = `Customise ${name}`;
  return (
    <AnchoredPopover
      anchor={anchor}
      name={title}
      width={POPOVER_PX}
      preventScroll
      onClose={onClose}
    >
      <div
        data-widget-customise=""
        className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
        onPointerDown={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.stopPropagation()}
      >
        <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
          {title}
        </span>
        <span className="text-[12px] font-medium text-slate-600 dark:text-slate-300">Show As</span>
        <OptionRows
          kind="single"
          label="Show As"
          selected={view}
          rows={views.map((v) => {
            const key = fieldWidgetKey(field.def.id, v);
            const taken = v !== view && widgets.includes(key);
            return {
              id: v,
              label: FIELD_WIDGET_VIEW_INFO[v].label,
              icon: <FieldWidgetArt view={v} size={16} />,
              detail: taken ? VIEW_ON_BOARD : FIELD_WIDGET_VIEW_INFO[v].description,
              // A sentence, read in full: two lines rather than cut short at the popover's width.
              wrapDetail: true,
              disabled: taken,
            };
          })}
          onPick={(v) => {
            const next = fieldWidgetKey(field.def.id, v as FieldWidgetView);
            if (next !== id) onPick(next);
            onClose();
          }}
        />
      </div>
    </AnchoredPopover>
  );
}
