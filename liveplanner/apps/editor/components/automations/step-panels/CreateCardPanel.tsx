'use client';

// Create a Card (docs/specs/026-plan/automations.md "Actions", "Create Card's Description and fields"): its card type,
// title, Description and some of its fields (each text with values), column, what it copies from the triggering card,
// and a Card field on the new card that points back at it.

import {
  AUTOMATION_CREATE_FIELDS_MAX,
  AUTOMATION_TEXT_MAX,
  isCreateFieldKind,
  type AutomationAction,
  type AutomationCreateField,
  type ItemTypeDef,
} from '@liveplanner/items';
import { Button, CloseIcon } from '@liveplanner/ui';
import type { AutomationOutline } from '../automation-outline';
import { ValueTextField } from '@liveworkspace/automations-ui/ValueInsert';
import { useRuleContext } from '@liveworkspace/automations-ui/rule-context';
import {
  ChipToggles,
  PanelField,
  PanelSelect,
} from '@liveworkspace/automations-ui/step-panels/panel-parts';

type CreateCard = AutomationAction & { kind: 'create_card' };
type Copy = NonNullable<CreateCard['copy']>[number];

const COPIES: readonly { value: Copy; label: string }[] = [
  { value: 'assignee', label: 'Assignee' },
  { value: 'labels', label: 'Labels' },
  { value: 'due', label: 'Due Date' },
];

export function CreateCardPanel({
  action,
  onChange,
  outline,
  invalid,
}: {
  action: CreateCard;
  onChange: (next: AutomationAction) => void;
  outline: AutomationOutline;
  invalid: boolean;
}) {
  // An Incoming Webhook rule runs with no card when its call names none, the only way a Create Card rule of it runs
  // (automations.md "Incoming Webhook"): there is no card to share a column with or copy from, so the panel offers
  // neither. With no column chosen the new card goes to its type's default column.
  const cardless = useRuleContext().incoming;
  const type = outline.types.find((t) => t.id === action.type);
  const cardFields = (type?.custom ?? []).filter((f) => f.kind === 'card');
  const { status: _s, ...noStatus } = action;
  const { linkField: _l, ...noLink } = action;
  const { description: _d, ...noDescription } = action;
  // A new type keeps only the fields it holds (none left: no list).
  const retyped = (id: string): CreateCard => {
    const next = { ...noLink, type: id };
    const to = outline.types.find((t) => t.id === id);
    const kept = (action.fields ?? []).filter((f) => to?.fields.includes(f.field));
    const { fields: _f, ...bare } = next;
    return kept.length ? { ...bare, fields: kept } : bare;
  };
  return (
    <div className="flex flex-col gap-4">
      <PanelField label="Card Type">
        {(id) => (
          <PanelSelect
            id={id}
            value={action.type}
            onChange={(e) => onChange(retyped(e.target.value))}
          >
            {type ? null : <option value={action.type}>A card type no longer here</option>}
            {outline.types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </PanelSelect>
        )}
      </PanelField>
      <ValueTextField
        label="Title"
        multiline={false}
        maxLength={200}
        value={action.title}
        invalid={invalid}
        onChange={(title) => onChange({ ...action, title })}
      />
      <ValueTextField
        label="Description"
        maxLength={AUTOMATION_TEXT_MAX}
        value={action.description ?? ''}
        onChange={(description) =>
          onChange(description ? { ...action, description } : noDescription)
        }
      />
      <SetFields
        type={type}
        fields={action.fields ?? []}
        invalid={invalid}
        onChange={(fields) => {
          const { fields: _f, ...bare } = action;
          onChange(fields.length ? { ...bare, fields } : bare);
        }}
      />
      <PanelField label="Column">
        {(id) => (
          <PanelSelect
            id={id}
            value={action.status ?? ''}
            onChange={(e) =>
              onChange(e.target.value ? { ...action, status: e.target.value } : noStatus)
            }
          >
            <option value="">
              {cardless ? "The Card Type's Default Column" : 'The Same Column'}
            </option>
            {action.status && !outline.columns.some((c) => c.status === action.status) ? (
              <option value={action.status}>A column no longer here</option>
            ) : null}
            {outline.columns.map((c) => (
              <option key={c.status} value={c.status}>
                {c.name}
              </option>
            ))}
          </PanelSelect>
        )}
      </PanelField>
      {cardless ? null : (
        <ChipToggles
          label="Copy From This Card"
          options={COPIES}
          value={action.copy ?? []}
          onChange={(copy) => onChange({ ...action, copy: copy as Copy[] })}
        />
      )}
      {(cardFields.length > 0 || action.linkField) && !cardless ? (
        <PanelField
          label="Link Back In"
          hint="A Card field on the new card that points at this one."
        >
          {(id) => (
            <PanelSelect
              id={id}
              value={action.linkField ?? ''}
              onChange={(e) =>
                onChange(e.target.value ? { ...action, linkField: e.target.value } : noLink)
              }
            >
              <option value="">No Link</option>
              {action.linkField && !cardFields.some((f) => f.id === action.linkField) ? (
                <option value={action.linkField}>A field no longer here</option>
              ) : null}
              {cardFields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </PanelSelect>
          )}
        </PanelField>
      ) : null}
    </div>
  );
}

// The fields of a type a Create Card may set: its custom Text, Long Text, Choice, Link, Email and Image fields.
export const settableFields = (type: Pick<ItemTypeDef, 'fields' | 'custom'> | undefined) =>
  type
    ? (type.custom ?? []).filter((f) => type.fields.includes(f.id) && isCreateFieldKind(f.kind))
    : [];

// Set Fields: a row per field (its name, its text with Insert a Value, Remove), then Add Field.
function SetFields({
  type,
  fields,
  invalid,
  onChange,
}: {
  type: Pick<ItemTypeDef, 'fields' | 'custom'> | undefined;
  fields: readonly AutomationCreateField[];
  invalid: boolean;
  onChange: (next: AutomationCreateField[]) => void;
}) {
  const settable = settableFields(type);
  const free = settable.filter((f) => !fields.some((s) => s.field === f.id));
  const canAdd = free.length > 0 && fields.length < AUTOMATION_CREATE_FIELDS_MAX;
  if (fields.length === 0 && settable.length === 0) return null;
  const set = (i: number, text: string) =>
    onChange(fields.map((f, j) => (j === i ? { ...f, text } : f)));
  return (
    <fieldset className="flex flex-col gap-2" data-create-fields="">
      <legend className="mb-1.5 text-[12px] font-semibold text-slate-700 dark:text-slate-200">
        Set Fields
      </legend>
      {fields.length ? (
        <ol className="flex flex-col gap-2">
          {fields.map((f, i) => {
            const def = settable.find((d) => d.id === f.field);
            const name = def?.label ?? 'A Field No Longer Here';
            return (
              <li key={f.field} className="flex items-end gap-1.5">
                <div className="min-w-0 flex-1">
                  <ValueTextField
                    label={name}
                    multiline={def?.kind === 'longtext'}
                    maxLength={AUTOMATION_TEXT_MAX}
                    value={f.text}
                    invalid={invalid && !f.text.trim()}
                    onChange={(text) => set(i, text)}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="xs"
                  className="mb-0.5 size-11 shrink-0 px-0 sm:size-9"
                  aria-label={`Remove ${name}`}
                  onClick={() => onChange(fields.filter((_, j) => j !== i))}
                >
                  <CloseIcon size={14} aria-hidden />
                </Button>
              </li>
            );
          })}
        </ol>
      ) : null}
      {canAdd ? (
        <PanelSelect
          aria-label="Add Field"
          value=""
          onChange={(e) => {
            if (e.target.value) onChange([...fields, { field: e.target.value, text: '' }]);
          }}
        >
          <option value="">Add Field…</option>
          {free.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </PanelSelect>
      ) : null}
      <p className="text-[12px] text-slate-500 dark:text-slate-400">
        A value the field can’t take, or one that is empty, leaves the field empty.
      </p>
    </fieldset>
  );
}
