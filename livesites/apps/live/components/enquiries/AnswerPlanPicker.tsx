'use client';
// The plan each answer becomes a card in (docs/specs/040-publishing/enquiries.md "The form's settings"; docs/specs/
// 030-site/section-library.md "A plan made for the answers"): the plan, its card type and its column, in the form's own
// settings and in the rule builder. The plans are the person's own (their token), and a plan's types and columns are
// read from it. With none to choose, or from the dropdown's last option, it makes a plan set up for the form.
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Select } from '@livesites/ui';
import { CompactEmptyState, PlanIcon } from '@liveworkspace/ui';
import { useRowMotion } from '@liveworkspace/workbench/hooks/ui/useRowMotion';
import type { ContactPlanAnswer, ContactPlanRequest } from '@livesites/api-schema';
import type { AnswerCard } from '@livesites/design/automations';
import type { CardTargetChoice, ListedSource } from '@liveworkspace/connected-content';
import { ConnectedError, connectedApi } from '@/lib/api/connected';
import { useConnectedOwner } from '../site/connected/useConnectedReads';
import { useContactPlanCreate } from '../site/design/useContactPlanCreate';

/** Where a card goes. Saved once all of it is picked; a plan alone is shown while its types are read. */
export type AnswerPlan = Omit<AnswerCard, 'kind'>;
export const NO_PLAN: AnswerPlan = { planId: '', cardTypeId: '', status: '' };
export const planPicked = (v: AnswerPlan): boolean => !!(v.planId && v.cardTypeId && v.status);

const failed = (err: unknown) =>
  err instanceof ConnectedError ? err.message : "Couldn't open it. Try again.";

const SELECT = 'h-8 w-full text-[13px] max-sm:h-11';
// The plan dropdown's last option: make a new plan for this form.
const NEW_PLAN = '__new_plan__';

/** The plan with its type and column set: the ones it has, else its first. */
export function settled(value: AnswerPlan, types: readonly CardTargetChoice[]): AnswerPlan {
  const type = types.find((t) => t.id === value.cardTypeId) ?? types[0];
  if (!type) return value;
  const column = type.columns.find((c) => c.status === value.status) ?? type.columns[0];
  return { ...value, cardTypeId: type.id, status: column?.status ?? '' };
}

export function AnswerPlanPicker({
  value,
  ask,
  unreached = false,
  disabled = false,
  labelled = false,
  onChange,
}: {
  value: AnswerPlan;
  /** What a plan made for the form has; null where there is no form to make one for. */
  ask: ContactPlanRequest | null;
  /** The plan can't be reached now: it is in the Trash, or whoever made the rule can't edit it. */
  unreached?: boolean;
  disabled?: boolean;
  /** Each select under its name, as the rule builder's panels have them. */
  labelled?: boolean;
  onChange: (next: AnswerPlan) => void;
}) {
  const ownerId = useConnectedOwner();
  const { planId } = value;
  const [plans, setPlans] = useState<{ list: ListedSource[]; error: string | null } | null>(null);
  const [targets, setTargets] = useState<{
    planId: string;
    list: CardTargetChoice[];
    error: string | null;
  } | null>(null);
  const maker = useContactPlanCreate(ownerId, ask ?? { siteName: '', fields: [] });
  // The empty state slides out as the plan made takes its place.
  const motion = useRowMotion();

  useEffect(() => {
    if (!ownerId || plans) return;
    const ctl = new AbortController();
    connectedApi.items(ownerId, 'form', '', ctl.signal).then(
      (list) => !ctl.signal.aborted && setPlans({ list, error: null }),
      (err) => !ctl.signal.aborted && setPlans({ list: [], error: failed(err) }),
    );
    return () => ctl.abort();
  }, [ownerId, plans]);

  useEffect(() => {
    if (!planId || !ownerId || targets?.planId === planId) return;
    const ctl = new AbortController();
    connectedApi.cardTargets(ownerId, planId, ctl.signal).then(
      (list) => !ctl.signal.aborted && setTargets({ planId, list, error: null }),
      (err) => !ctl.signal.aborted && setTargets({ planId, list: [], error: failed(err) }),
    );
    return () => ctl.abort();
  }, [planId, ownerId, targets?.planId]);

  const shown = targets?.planId === planId ? targets : null;
  const type = shown?.list.find((t) => t.id === value.cardTypeId);
  const noPlans = !!plans && !plans.error && !plans.list.length && !planId;
  // The plan made joins the list and is chosen with its card type and first column.
  const chooseMade = (made: ContactPlanAnswer) => {
    const listed: ListedSource = {
      kind: 'form',
      app: 'liveplanner',
      itemId: made.plan.itemId,
      name: made.plan.name,
      detail: 'Plan',
      updatedAt: Date.now(),
    };
    setPlans((p) => ({
      list: [listed, ...(p?.list ?? []).filter((x) => x.itemId !== listed.itemId)],
      error: null,
    }));
    setTargets(null);
    onChange({
      planId: made.plan.itemId,
      planName: made.plan.name,
      cardTypeId: made.cardTypeId,
      status: made.status,
    });
  };
  const makePlan = async () => {
    const made = await maker.create();
    if (!made) return;
    if (noPlans) motion.leave(0, () => chooseMade(made));
    else chooseMade(made);
  };
  // A plan's first type and column, once they are read, so a chosen plan always names somewhere to land. One it can't
  // be read for keeps what it had.
  useEffect(() => {
    if (!shown || shown.error || !shown.list.length || unreached) return;
    const next = settled(value, shown.list);
    if (next.cardTypeId !== value.cardTypeId || next.status !== value.status) onChange(next);
  }, [shown, value, unreached, onChange]);

  const field = (name: string, control: ReactNode) =>
    labelled ? (
      <div className="flex min-w-0 flex-col gap-1.5">
        <span aria-hidden className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">
          {name}
        </span>
        {control}
      </div>
    ) : (
      control
    );

  return (
    <div className="space-y-2">
      {noPlans && ask ? (
        <div {...motion.rowProps(0)}>
          <CompactEmptyState
            icon={<PlanIcon />}
            title="No Plans Yet"
            description="Make one set up for this form: its fields, and a board of New, Replied and Done."
            className="animate-slide-row-in rounded-lg border border-dashed border-slate-200 dark:border-slate-700"
            action={
              <Button
                variant="secondary"
                size="xs"
                busy={maker.busy}
                onClick={() => void makePlan()}
              >
                {maker.busy ? 'Creating Plan…' : 'Create a Plan for Answers'}
              </Button>
            }
          />
        </div>
      ) : (
        field(
          'Plan',
          <Select
            aria-label="Plan"
            aria-invalid={unreached || undefined}
            size="md"
            value={maker.busy ? NEW_PLAN : planId}
            disabled={disabled || maker.busy}
            onChange={(e) => {
              if (e.currentTarget.value === NEW_PLAN) return void makePlan();
              const plan = plans?.list.find((p) => p.itemId === e.currentTarget.value);
              if (!plan) return;
              setTargets(null);
              onChange({ planId: plan.itemId, planName: plan.name, cardTypeId: '', status: '' });
            }}
            className="w-full"
            selectClassName={SELECT}
          >
            {!planId && !maker.busy ? <option value="">Choose a Plan…</option> : null}
            {planId && !plans?.list.some((p) => p.itemId === planId) ? (
              <option value={planId}>{value.planName ?? 'This Plan'}</option>
            ) : null}
            {(plans?.list ?? []).map((p) => (
              <option key={p.itemId} value={p.itemId}>
                {p.name}
              </option>
            ))}
            {plans && !plans.error && ask ? (
              <option value={NEW_PLAN}>
                {maker.busy ? 'Creating Plan…' : 'Create a New Plan…'}
              </option>
            ) : null}
          </Select>,
        )
      )}
      {unreached ? <Problem>This plan can&rsquo;t be reached. Pick another.</Problem> : null}
      {plans?.error ? <Problem>{plans.error}</Problem> : null}
      {maker.error ? <Problem>{maker.error}</Problem> : null}
      {shown?.error && !unreached ? <Problem>{shown.error}</Problem> : null}
      {shown && !shown.error && !shown.list.length ? (
        <Problem>This plan has no board to put cards on.</Problem>
      ) : null}
      {shown?.list.length ? (
        <div className="grid animate-slide-row-in grid-cols-2 gap-1.5">
          {field(
            'Card Type',
            <Select
              aria-label="Card Type"
              size="md"
              value={value.cardTypeId}
              disabled={disabled}
              onChange={(e) =>
                onChange(
                  settled({ ...value, cardTypeId: e.currentTarget.value, status: '' }, shown.list),
                )
              }
              className="min-w-0"
              selectClassName={SELECT}
            >
              {shown.list.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>,
          )}
          {field(
            'Status',
            <Select
              aria-label="Status"
              size="md"
              value={value.status}
              disabled={disabled}
              onChange={(e) => onChange({ ...value, status: e.currentTarget.value })}
              className="min-w-0"
              selectClassName={SELECT}
            >
              {(type?.columns ?? []).map((c) => (
                <option key={c.status} value={c.status}>
                  {c.name}
                </option>
              ))}
            </Select>,
          )}
        </div>
      ) : null}
      {noPlans ? null : (
        <p className="text-xs text-pretty text-slate-600 dark:text-slate-300">
          Each answer becomes one card, every answer in its own field.
        </p>
      )}
    </div>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="animate-slide-row-in text-xs text-red-700 dark:text-red-300">
      {children}
    </p>
  );
}
