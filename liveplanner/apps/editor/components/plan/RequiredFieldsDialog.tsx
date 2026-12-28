'use client';

// New {Type} (docs/specs/026-plan/item-types.md "Required fields"): a card whose type requires fields it lacks asks
// for them before it is made: its title and each missing field, with the card panel's own controls. Create waits
// until every one has a value; Cancel (or the cross, or Escape) makes nothing.
import { CrossPlanCardField } from './cross-plan/CrossPlanCardField';
import { useId, useRef, useState } from 'react';
import {
  ITEM_TITLE_MAX,
  builtInFieldOfKind,
  isEmptyFieldValue,
  linkCandidates,
  holdsSeveral,
  linkTypesOf,
  type ItemFields,
  type ItemFieldValue,
} from '@liveplanner/items';
import { Button, CheckIcon, CloseIcon, TextInput } from '@liveplanner/ui';
import type { RequiredFieldsRequest } from '@/hooks/plan/useRequiredFieldsGate';
import { BuiltInKindField } from './BuiltInKindField';
import { CustomFieldEditor } from './CustomFieldEditor';
import { LinkedCardField } from './LinkedCardField';
import { ItemDetailsRow } from './ItemPanelLayout';
import { PlanModal } from './PlanModal';
import { requiredFieldsHeroArt } from './RequiredFieldsHeroArt';
import { usePlan } from './PlanContext';

export function RequiredFieldsDialog({
  request,
  onDone,
}: {
  request: RequiredFieldsRequest;
  // The filled fields on Create; null on Cancel.
  onDone: (filled: ItemFields | null) => void;
}) {
  const plan = usePlan();
  const base = useId();
  const { type, missing } = request;
  const [title, setTitle] = useState(
    typeof request.fields['title'] === 'string' ? request.fields['title'] : type.newTitle,
  );
  const [values, setValues] = useState<Record<string, ItemFieldValue | undefined>>({});
  // The values as last saved by their editors, ahead of the next render: Create reads one saved by its own press.
  const latest = useRef<Record<string, ItemFieldValue | undefined>>({});
  const set = (id: string, v: ItemFieldValue | undefined) => {
    latest.current = { ...latest.current, [id]: v };
    setValues(latest.current);
  };
  const empty = missing.filter((f) => isEmptyFieldValue(values[f.id]));
  const ready = title.trim().length > 0 && empty.length === 0;
  const create = () => {
    // A value still being typed (a number, a text) saves as its box is left: Enter in it leaves it first.
    const box = document.activeElement;
    if (box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement) box.blur();
    const now = latest.current;
    if (!title.trim() || missing.some((f) => isEmptyFieldValue(now[f.id]))) return;
    const filled: ItemFields = { ...request.fields, title: title.trim() };
    for (const f of missing) filled[f.id] = now[f.id]!;
    onDone(filled);
  };
  const items = plan?.items ?? new Map();
  return (
    <PlanModal
      art={requiredFieldsHeroArt}
      title={`New ${type.label}`}
      help="planCardTypes"
      onClose={() => onDone(null)}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create();
        }}
      >
        <p className="mb-4 text-[13px] text-slate-600 dark:text-slate-300">
          {type.label} cards need {missing.length === 1 ? 'this field' : 'these fields'} before
          they’re made.
        </p>
        <ItemDetailsRow label="Title" htmlFor={`${base}-title`} required>
          <TextInput
            id={`${base}-title`}
            compact
            value={title}
            maxLength={ITEM_TITLE_MAX}
            onChange={(e) => setTitle(e.target.value)}
          />
        </ItemDetailsRow>
        {missing.map((f) => {
          const id = `${base}-${f.id}`;
          const linkTypes = f.kind === 'card' ? linkTypesOf(f) : [];
          return (
            <ItemDetailsRow key={f.id} label={f.label} htmlFor={id} required>
              {f.kind === 'card' && f.linkPlan ? (
                // Another plan's cards, searched there with the person's own access.
                <CrossPlanCardField
                  id={id}
                  label={f.label}
                  field={f}
                  value={values[f.id]}
                  ownerId={plan?.itemsScope?.ownerId ?? ''}
                  disabled={false}
                  onSave={(v) => set(f.id, v)}
                />
              ) : linkTypes.length ? (
                <LinkedCardField
                  id={id}
                  label={f.label}
                  value={values[f.id]}
                  candidates={linkCandidates(items.values(), linkTypes, '')}
                  items={items}
                  types={plan?.types ?? [type]}
                  disabled={false}
                  onSave={(v) => set(f.id, v)}
                  multiple={holdsSeveral(f)}
                />
              ) : builtInFieldOfKind(f.kind) ? (
                <BuiltInKindField
                  id={id}
                  field={f.id}
                  label={f.label}
                  kind={f.kind}
                  multiple={holdsSeveral(f)}
                  value={values[f.id]}
                  onSave={(v) => set(f.id, v)}
                />
              ) : (
                <CustomFieldEditor
                  id={id}
                  field={f}
                  value={values[f.id]}
                  disabled={false}
                  onSave={(v) => {
                    set(f.id, v);
                    return true;
                  }}
                />
              )}
            </ItemDetailsRow>
          );
        })}
        <div className="mt-5 flex items-center justify-end gap-2">
          {!ready ? (
            <p className="mr-auto text-[12px] text-slate-500 dark:text-slate-400" role="note">
              {title.trim() ? `Fill in ${empty.map((f) => f.label).join(', ')}` : 'Add a title'}
            </p>
          ) : null}
          <Button type="button" variant="secondary" size="sm" onClick={() => onDone(null)}>
            <CloseIcon size={12} />
            Cancel
          </Button>
          {/* Never truly disabled: a press on it, or Enter, is what saves the last value typed. */}
          <Button type="submit" size="sm" aria-disabled={!ready || undefined}>
            <CheckIcon size={12} />
            Create
          </Button>
        </div>
      </form>
    </PlanModal>
  );
}
