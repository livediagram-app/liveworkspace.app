'use client';

// A field metric's **View** row in its slot's Slot section (docs/specs/026-plan/plan-views.md "Field metrics"): the
// views its field offers (Sum, Average, Range, Spread for a Currency; Breakdown, Donut for a Choice), one chosen. A
// choice is one undo step on the element (updateView), keeping the slot's name; an Editor's, as the section is.
import {
  ITEM_TYPES,
  FIELD_WIDGET_VIEW_INFO,
  fieldWidgetKey,
  fieldWidgetState,
  planFields,
  planViewField,
  viewsOfField,
  type FieldWidgetKey,
  type FieldWidgetView,
} from '@liveplanner/items';
import type { Element, ShapeElement } from '@liveplanner/project';
import { SegmentedRadio } from '@liveworkspace/workbench/components/primitives/SegmentedRadio';
import { usePlan } from '../PlanContext';
import { SettingsBody } from '../settings-panel-parts';

// The field metric an element is, or null for anything else.
export function fieldViewOf(element: Element | undefined): ShapeElement | null {
  if (element?.type !== 'shape' || element.shape !== 'plan-view' || !element.planView) return null;
  return planViewField(element.planView.view) ? element : null;
}

export function FieldViewField({ element }: { element: ShapeElement }) {
  const plan = usePlan();
  const stored = element.planView!;
  const at = planViewField(stored.view)!;
  const state = fieldWidgetState(
    stored.view as FieldWidgetKey,
    planFields(plan?.types ?? ITEM_TYPES, false),
  );
  // A field gone, or one with a single view, has nothing to choose between.
  const views = state.state === 'ok' ? viewsOfField(state.field.def) : [];
  if (!plan?.canEdit || views.length < 2) return null;
  return (
    <SettingsBody>
      <div className="flex flex-col gap-1.5">
        <span className="px-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">View</span>
        <SegmentedRadio<FieldWidgetView>
          label="View"
          options={views.map((v) => ({ id: v, label: shortLabel(v) }))}
          value={at.view}
          onChange={(view) => {
            plan.updateView(element.id, { ...stored, view: fieldWidgetKey(at.fieldId, view) });
          }}
        />
      </div>
    </SettingsBody>
  );
}

// A view's name short enough for a segment ("Stars" for Average Stars).
const shortLabel = (view: FieldWidgetView) =>
  view === 'stars' ? 'Stars' : FIELD_WIDGET_VIEW_INFO[view].label;
