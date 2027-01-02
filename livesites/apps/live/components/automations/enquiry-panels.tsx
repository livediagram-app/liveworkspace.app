'use client';

// The panels of a Contact form's own kinds (docs/specs/013-workspace/automations.md "Triggers of its own";
// docs/specs/040-publishing/enquiries.md): which form is heard and what one answer costs, the plan an answer becomes a
// card in, and what is asked of an answer. Forms are named by their page and fields by their label, both kept by id,
// so renaming one breaks nothing. Loaded with the screen.

import { useMemo } from 'react';
import { TextInput } from '@liveworkspace/ui';
import {
  CONTACT_ANSWERED,
  type AnswerCard,
  type AnswerCondition,
  type AnswerOp,
  type ContactAnswered,
} from '@livesites/design/automations';
import type {
  ActionPanelProps,
  ConditionPanelProps,
  TriggerPanelProps,
} from '@liveworkspace/automations-ui/kit';
import type { ItemPart } from '@liveworkspace/automations/item';
import type { ItemUiOutline } from '@liveworkspace/automations-ui/item';
import { useRuleContext } from '@liveworkspace/automations-ui/rule-context';
import {
  PanelField,
  PanelNote,
  PanelSelect,
} from '@liveworkspace/automations-ui/step-panels/panel-parts';
import { AnswerPlanPicker } from '@/components/enquiries/AnswerPlanPicker';
import { contactPlanAsk } from '@/components/enquiries/contact-plan-ask';
import { useSite } from '@/components/site/useSite';
import { formFields, useSiteRefs } from './site-refs';

/** The one form the rule hears, or undefined for any. */
function useHeardForm(): string | undefined {
  const trigger = useRuleContext().body?.trigger as ItemPart | undefined;
  const form = trigger?.['form'];
  return typeof form === 'string' && form ? form : undefined;
}

// The select's value for no one form: no section's id.
const ANY_FORM = '*';

/** Which form, and what an answer costs. */
export function ContactAnsweredPanel({
  trigger,
  onChange,
}: TriggerPanelProps<ContactAnswered, ItemUiOutline>) {
  const { form: forms } = useSiteRefs();
  const value = trigger.form;
  return (
    <div className="flex flex-col gap-4">
      <PanelField label="Form">
        {(id) => (
          <PanelSelect
            id={id}
            aria-invalid={value === '' || undefined}
            value={value ?? ANY_FORM}
            onChange={(e) => {
              const picked = forms.find((f) => f.id === e.target.value);
              if (picked) onChange({ kind: CONTACT_ANSWERED, form: picked.id, name: picked.name });
              else if (e.target.value === ANY_FORM) onChange({ kind: CONTACT_ANSWERED });
            }}
          >
            {value === '' ? <option value="">Pick a form</option> : null}
            <option value={ANY_FORM}>Any Form on This Site</option>
            {value && !forms.some((f) => f.id === value) ? (
              <option value={value}>{`${trigger.name || 'A form'} (No Longer Here)`}</option>
            ) : null}
            {forms.map((f) => (
              <option key={f.id} value={f.id}>
                {`The Form on ${f.name}`}
              </option>
            ))}
          </PanelSelect>
        )}
      </PanelField>
      <PanelNote>
        Every answer is kept in Enquiries first, then the steps run. If one step fails, the others
        still go.
      </PanelNote>
      <PanelNote>
        1 run for each answer. Slack, Teams and webhook steps use 1 more each. Spam never uses a
        run.
      </PanelNote>
    </div>
  );
}

/** The plan, its card type and its column. */
export function AnswerCardPanel({ action, onChange }: ActionPanelProps<AnswerCard, ItemUiOutline>) {
  const { site } = useSite();
  const form = useHeardForm();
  const ask = useMemo(() => contactPlanAsk(site, form), [site, form]);
  const { kind, ...value } = action;
  return (
    <AnswerPlanPicker
      labelled
      value={value}
      ask={ask}
      onChange={(to) => onChange({ kind, ...to })}
    />
  );
}

// An op and its opposite, as one select.
const MATCHES: readonly { value: string; op: AnswerOp; not?: true; label: string }[] = [
  { value: 'contains', op: 'contains', label: 'Contains' },
  { value: 'not-contains', op: 'contains', not: true, label: 'Does Not Contain' },
  { value: 'is', op: 'is', label: 'Is' },
  { value: 'not-is', op: 'is', not: true, label: 'Is Not' },
  { value: 'empty', op: 'empty', label: 'Is Empty' },
  { value: 'not-empty', op: 'empty', not: true, label: 'Is Not Empty' },
];
const WORDS_MAX = 200;

/** What a field of the answer says. */
export function AnswerPanel({
  condition,
  onChange,
}: ConditionPanelProps<AnswerCondition, ItemUiOutline>) {
  const { form: forms } = useSiteRefs();
  const fields = formFields(forms, useHeardForm());
  const { field, label } = condition;
  const match = MATCHES.find((m) => m.op === condition.op && !!m.not === !!condition.not)!;
  return (
    <div className="flex flex-col gap-4">
      <PanelField label="Field">
        {(id) => (
          <PanelSelect
            id={id}
            value={field}
            onChange={(e) => {
              const picked = fields.find((f) => f.id === e.target.value);
              const { label: _was, ...rest } = condition;
              onChange({
                ...rest,
                field: picked?.id ?? 'all',
                ...(picked ? { label: picked.label } : {}),
              });
            }}
          >
            <option value="all">Any Answer</option>
            {field !== 'all' && !fields.some((f) => f.id === field) ? (
              <option value={field}>{`${label || 'A field'} (No Longer Here)`}</option>
            ) : null}
            {fields.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </PanelSelect>
        )}
      </PanelField>
      <PanelField label="Match">
        {(id) => (
          <PanelSelect
            id={id}
            value={match.value}
            onChange={(e) => {
              const next = MATCHES.find((m) => m.value === e.target.value)!;
              const { not: _not, text, ...rest } = condition;
              onChange({
                ...rest,
                op: next.op,
                ...(next.op === 'empty' ? {} : { text: text ?? '' }),
                ...(next.not ? { not: true as const } : {}),
              });
            }}
          >
            {MATCHES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </PanelSelect>
        )}
      </PanelField>
      {condition.op === 'empty' ? null : (
        <PanelField label="Words" hint="Capital letters make no difference.">
          {(id, hintId) => (
            <TextInput
              compact
              id={id}
              {...(hintId ? { hintId } : {})}
              maxLength={WORDS_MAX}
              value={condition.text ?? ''}
              placeholder="wedding"
              onChange={(e) => onChange({ ...condition, text: e.target.value })}
            />
          )}
        </PanelField>
      )}
    </div>
  );
}
