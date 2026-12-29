'use client';
// A Contact section's Send Answers To (docs/specs/030-site/section-library.md "Contact", "Where the answers go"):
// Email, to the site owner's own account address, or Plan, one card a message in a liveplanner plan they edit,
// with its card type and its column. The plans are the person's own (their token), and a plan's types and columns
// are read from it. A form does one or the other. With none to choose, or from the dropdown's last option, it makes a
// plan set up for the form ("A plan made for the answers") and sends to it.
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Button, Select } from '@livesites/ui';
import { CompactEmptyState, PlanIcon } from '@liveworkspace/ui';
import { useRowMotion } from '@liveworkspace/workbench/hooks/ui/useRowMotion';
import type { ContactPlanAnswer, ContactPlanRequest } from '@livesites/api-schema';
import type { CardTargetChoice, ListedSource } from '@liveworkspace/connected-content';
import {
  sendToOf,
  type ContactSendTo as SendTo,
  type Site,
  type SiteSection,
} from '@livesites/design/site';
import { ConnectedError, connectedApi } from '@/lib/api/connected';
import { PanelSection } from '../site-ui';
import { PictureChoice } from './fields';
import { useConnectedOwner } from '../connected/useConnectedReads';
import { useContactPlanCreate } from './useContactPlanCreate';
import { useContactReach } from '../../publish/useContactReach';

type Kind = SendTo['kind'];
const KINDS: readonly { id: Kind; label: string }[] = [
  { id: 'email', label: 'Email' },
  { id: 'plan', label: 'Plan' },
];

const failed = (err: unknown) =>
  err instanceof ConnectedError ? err.message : "Couldn't open it. Try again.";

const SELECT = 'h-8 w-full text-[13px]';
// The plan dropdown's last option: make a new plan for this form.
const NEW_PLAN = '__new_plan__';

export function ContactSendTo({
  section,
  site = null,
  form,
  onChange,
}: {
  section: SiteSection;
  /** The site, for the api's reach check of the form's plan. */
  site?: Site | null;
  /** The site's name and the form's fields, for a plan made for it. */
  form: ContactPlanRequest;
  onChange: (next: SendTo) => void;
}) {
  const ownerId = useConnectedOwner();
  const value = sendToOf(section);
  // The person who chose the plan can no longer edit it (section-library.md "Who chose the plan").
  const unreached = useContactReach(site).has(section.id);
  const planId = value.kind === 'plan' ? value.planId : '';
  const [plans, setPlans] = useState<{ list: ListedSource[]; error: string | null } | null>(null);
  const [targets, setTargets] = useState<{
    planId: string;
    list: CardTargetChoice[];
    error: string | null;
  } | null>(null);
  const ids = { plan: useId(), type: useId(), status: useId() };
  const maker = useContactPlanCreate(ownerId, form);
  // The empty state slides out as the plan made takes its place.
  const motion = useRowMotion();

  useEffect(() => {
    if (value.kind !== 'plan' || !ownerId || plans) return;
    const ctl = new AbortController();
    connectedApi.items(ownerId, 'form', '', ctl.signal).then(
      (list) => !ctl.signal.aborted && setPlans({ list, error: null }),
      (err) => !ctl.signal.aborted && setPlans({ list: [], error: failed(err) }),
    );
    return () => ctl.abort();
  }, [value.kind, ownerId, plans]);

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
  const type = value.kind === 'plan' ? shown?.list.find((t) => t.id === value.cardTypeId) : null;
  const pick = (plan: ListedSource) => {
    setTargets(null);
    onChange({
      kind: 'plan',
      planId: plan.itemId,
      planName: plan.name,
      cardTypeId: '',
      status: '',
    });
  };
  const noPlans = !!plans && !plans.error && !plans.list.length && !planId;
  const makePlan = async () => {
    const made = await maker.create();
    if (!made) return;
    if (noPlans) motion.leave(0, () => chooseMade(made));
    else chooseMade(made);
  };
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
      kind: 'plan',
      planId: made.plan.itemId,
      planName: made.plan.name,
      cardTypeId: made.cardTypeId,
      status: made.status,
    });
  };
  // A plan's first type and column, once they are read, so a chosen plan always names somewhere to land.
  useEffect(() => {
    if (value.kind !== 'plan' || !shown || shown.error) return;
    const first = shown.list[0];
    const okType = shown.list.find((t) => t.id === value.cardTypeId);
    if (!okType && first)
      onChange({ ...value, cardTypeId: first.id, status: first.columns[0]?.status ?? '' });
    else if (okType && !okType.columns.some((c) => c.status === value.status) && okType.columns[0])
      onChange({ ...value, status: okType.columns[0].status });
  }, [shown, value, onChange]);

  return (
    <PanelSection title="Send Answers To">
      <div className="space-y-2">
        <PictureChoice<Kind>
          label="Send Answers To"
          options={KINDS.map((k) => ({
            value: k.id,
            label: k.label,
            picture: null,
            caption: true,
          }))}
          value={value.kind}
          onChange={(next) => {
            if (next === value.kind) return;
            onChange(
              next === 'email'
                ? { kind: 'email' }
                : { kind: 'plan', planId: '', cardTypeId: '', status: '' },
            );
          }}
        />
        {value.kind === 'email' ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Each message is emailed to your account email. Reply to it to answer.
          </p>
        ) : (
          <>
            {noPlans ? (
              <div {...motion.rowProps(0)}>
                <CompactEmptyState
                  icon={<PlanIcon />}
                  title="No plans yet"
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
              <Select
                id={ids.plan}
                aria-label="Plan"
                size="md"
                value={maker.busy ? NEW_PLAN : planId}
                disabled={maker.busy}
                onChange={(e) => {
                  if (e.currentTarget.value === NEW_PLAN) return void makePlan();
                  const plan = plans?.list.find((p) => p.itemId === e.currentTarget.value);
                  if (plan) pick(plan);
                }}
                className="w-full"
                selectClassName={SELECT}
              >
                {!planId && !maker.busy ? <option value="">Choose a Plan…</option> : null}
                {planId && !plans?.list.some((p) => p.itemId === planId) ? (
                  <option value={planId}>{value.planName ?? 'This plan'}</option>
                ) : null}
                {(plans?.list ?? []).map((p) => (
                  <option key={p.itemId} value={p.itemId}>
                    {p.name}
                  </option>
                ))}
                {plans && !plans.error ? (
                  <option value={NEW_PLAN}>
                    {maker.busy ? 'Creating Plan…' : 'Create a New Plan…'}
                  </option>
                ) : null}
              </Select>
            )}
            {unreached ? (
              <Problem>The plan this form sends to can&rsquo;t be reached.</Problem>
            ) : null}
            {plans?.error ? <Problem>{plans.error}</Problem> : null}
            {maker.error ? <Problem>{maker.error}</Problem> : null}
            {shown?.error ? <Problem>{shown.error}</Problem> : null}
            {shown && !shown.error && !shown.list.length ? (
              <Problem>This plan has no board to put cards on.</Problem>
            ) : null}
            {shown?.list.length ? (
              <div className="grid animate-slide-row-in grid-cols-2 gap-1.5">
                <Select
                  id={ids.type}
                  aria-label="Card Type"
                  size="md"
                  value={value.cardTypeId}
                  onChange={(e) => {
                    const t = shown.list.find((x) => x.id === e.currentTarget.value);
                    if (t)
                      onChange({ ...value, cardTypeId: t.id, status: t.columns[0]?.status ?? '' });
                  }}
                  className="min-w-0"
                  selectClassName={SELECT}
                >
                  {shown.list.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </Select>
                <Select
                  id={ids.status}
                  aria-label="Status"
                  size="md"
                  value={value.status}
                  onChange={(e) => onChange({ ...value, status: e.currentTarget.value })}
                  className="min-w-0"
                  selectClassName={SELECT}
                >
                  {(type?.columns ?? []).map((c) => (
                    <option key={c.status} value={c.status}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Each message becomes one card, with every answer in its description.
            </p>
          </>
        )}
      </div>
    </PanelSection>
  );
}

function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="animate-slide-row-in text-xs text-red-700 dark:text-red-300">
      {children}
    </p>
  );
}
