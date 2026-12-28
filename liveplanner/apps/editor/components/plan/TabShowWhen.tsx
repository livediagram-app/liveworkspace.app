'use client';

// A tab's Show When in the type editor (docs/specs/026-plan/card-conditions.md "Show When"): none by default (the tab
// shows on every card), or one condition on the type's own fields, built with FieldConditionRow. Overview and Details
// always show and offer none. A condition whose field is gone is flagged: the tab shows on every card until it is
// changed or removed.
import { useMemo } from 'react';
import { type FieldCondition, type ItemTypeDef, type ItemTypeTab } from '@liveplanner/items';
import { Button, PlusIcon } from '@liveplanner/ui';
import { track } from '@/lib/telemetry';
import { usePlan } from './PlanContext';
import { FieldConditionRow, firstCondition, type ConditionChoices } from './FieldConditionRow';

const NO_PEOPLE: ConditionChoices['people'] = [];

// What a condition's value pickers offer, from the plan: its states by name, its people and its cards.
export function useConditionChoices(): ConditionChoices {
  const plan = usePlan();
  const statusNames = plan?.statusNames;
  const people = plan?.people ?? NO_PEOPLE;
  const cards = plan?.items;
  const types = plan?.types;
  return useMemo(
    () => ({
      statuses: [...(statusNames ?? new Map<string, string>())].map(([status, name]) => ({
        status,
        name,
      })),
      people,
      cards,
      types,
    }),
    [statusNames, people, cards, types],
  );
}

export function TabShowWhen({
  type,
  tab,
  tabName,
  onChange,
  readOnly,
}: {
  type: Pick<ItemTypeDef, 'fields' | 'custom' | 'fieldLabels'>;
  tab: ItemTypeTab;
  tabName: string;
  onChange: (showWhen: FieldCondition | undefined) => void;
  readOnly?: boolean | undefined;
}) {
  const choices = useConditionChoices();
  const first = firstCondition(type, choices);
  if (!tab.showWhen) {
    if (readOnly) return null;
    return (
      <div className="flex flex-wrap items-center gap-2 px-1 pb-1">
        <span className="text-[12px] text-slate-500 dark:text-slate-400">Shows on every card.</span>
        <Button
          variant="ghost"
          size="xs"
          disabled={!first}
          aria-label={`Show ${tabName} only when`}
          onClick={() => {
            if (!first) return;
            track('Plan', 'Changed', 'TabCondition');
            onChange(first);
          }}
        >
          <PlusIcon size={12} />
          Show Only When…
        </Button>
        {first ? null : (
          <span className="text-[12px] text-slate-500 dark:text-slate-400">
            Add a field a condition can test first, such as a Checkbox.
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="mx-1 mb-1 flex flex-col gap-1.5 rounded-lg border border-brand-200 bg-brand-50/60 px-2 py-1.5 dark:border-brand-500/30 dark:bg-brand-500/10">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-800 dark:text-brand-200">
        Show When
      </span>
      <FieldConditionRow
        type={type}
        value={tab.showWhen}
        label={`Show ${tabName} when`}
        choices={choices}
        readOnly={readOnly}
        onChange={onChange}
        onRemove={() => {
          track('Plan', 'Changed', 'TabCondition');
          onChange(undefined);
        }}
      />
      <p className="text-[12px] text-slate-500 dark:text-slate-400">
        Hidden, the tab keeps its fields’ values, and its required fields don’t stop a save.
      </p>
    </div>
  );
}
