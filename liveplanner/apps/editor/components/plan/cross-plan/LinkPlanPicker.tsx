'use client';

// A Card field's In Plan and Links To, in the type editor's field form and Add Field's Shape step (docs/specs/026-plan/
// item-types.md "Card fields across plans" "Setting it up"). In Plan offers This plan, then the plans the person can
// open in this plan's space (the index's list of their plans kept to the same team, or to their own outside a team,
// "The same space"; most recent first, this one left out), by name. Picking another plan reads
// its card types for Links To and ticks its first; This plan again goes back to this plan's first type. An offline
// plan, a guest on a share link and a workbench frame offer This plan only, and see no In Plan menu at all.
import {
  ITEM_TYPES,
  storedLinkTypesOf,
  withLinkTypes,
  type CustomFieldDef,
  type ItemTypeDef,
} from '@liveplanner/items';
import { Select } from '@liveplanner/ui';
import { useEffect, useState } from 'react';
import { fetchPlanTypes } from '../../../lib/api/card-briefs';
import { isWorkbenchConfined } from '../../../lib/api/workbench-confinement';
import { isOfflineIdSync, OFFLINE_OWNER_ID } from '../../../lib/offline/offline-store';
import { sameItemScope, itemScopeOf, type ItemScope } from '@liveworkspace/index-client';
import type { ProjectListItem } from '../../../lib/api/projects';
import { usePlanList, usePlanScope } from '../../../hooks/persistence/usePlanList';
import { LinksToPicker } from '../LinksToPicker';
import { usePlan } from '../PlanContext';

type LinkTypes =
  { state: 'loading' } | { state: 'ok'; types: readonly ItemTypeDef[] } | { state: 'failed' };

// Each plan's card types, read once a page.
const typesRead = new Map<string, Promise<readonly ItemTypeDef[] | null>>();

// A plan's card types, the one read of them shared by every caller; a failed read is asked again next time.
function readPlanTypes(ownerId: string, plan: string): Promise<readonly ItemTypeDef[] | null> {
  const key = `${ownerId} ${plan}`;
  let read = typesRead.get(key);
  if (!read) {
    read = fetchPlanTypes(ownerId, plan).then((types) => {
      if (!types) typesRead.delete(key);
      return types;
    });
    typesRead.set(key, read);
  }
  return read;
}

/** Another plan's card types, read with the person's own access; `failed` when they can't open it. */
export function useLinkPlanTypes(ownerId: string, plan: string | undefined): LinkTypes | null {
  // The last answer, with the plan it answers: any other is still loading.
  const [answered, setAnswered] = useState<{ key: string; types: LinkTypes } | null>(null);
  const key = `${ownerId} ${plan ?? ''}`;
  useEffect(() => {
    if (!plan) return undefined;
    let live = true;
    void readPlanTypes(ownerId, plan).then((types) => {
      if (live)
        setAnswered({
          key: `${ownerId} ${plan}`,
          types: types ? { state: 'ok', types } : { state: 'failed' },
        });
    });
    return () => {
      live = false;
    };
  }, [ownerId, plan]);
  if (!plan) return null;
  return answered?.key === key ? answered.types : { state: 'loading' };
}

/** Whether this session may link a field to another plan: signed in, on a cloud plan, outside a workbench frame. */
export function useCanLinkOtherPlans(): boolean {
  const plan = usePlan();
  const scope = plan?.itemsScope;
  return (
    !!scope &&
    !plan?.guest &&
    scope.ownerId !== OFFLINE_OWNER_ID &&
    !isOfflineIdSync(scope.projectId) &&
    !isWorkbenchConfined()
  );
}

/** The plans In Plan offers: those in `scope` (this plan's space), this one left out, the most recent first. None
 *  while this plan's space is unknown. */
export function plansInSpace(
  list: readonly ProjectListItem[],
  here: string | undefined,
  scope: ItemScope | null,
): ProjectListItem[] {
  if (!scope) return [];
  return list
    .filter((p) => p.id !== here && sameItemScope(scope, itemScopeOf(p)))
    .sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
}

type Field = Omit<CustomFieldDef, 'id'> & Partial<Pick<CustomFieldDef, 'id'>>;

const LABEL = 'text-[12px] font-medium text-slate-700 dark:text-slate-200';

export function LinkPlanField({
  field,
  onChange,
  labelled = false,
}: {
  field: Field;
  // Both link keys always, with the plan, so a patch clears what the new plan no longer needs.
  onChange: (patch: Pick<CustomFieldDef, 'linkType' | 'linkTypes' | 'linkPlan'>) => void;
  // Add Field's Shape step names each setting above it; the field form doesn't.
  labelled?: boolean;
}) {
  const plan = usePlan();
  const ownerId = plan?.itemsScope?.ownerId ?? '';
  const here = plan?.itemsScope?.projectId;
  const canLink = useCanLinkOtherPlans();
  const { projectList } = usePlanList(canLink, ownerId);
  const others = plansInSpace(projectList, here, usePlanScope(canLink, here, projectList));
  const linkPlan = field.linkPlan;
  const remote = useLinkPlanTypes(ownerId, linkPlan);
  const value = storedLinkTypesOf(field);
  // A field already linking to a plan not in the list (in another space, shared with them some other way, or gone)
  // keeps it, named Another plan: it works as saved.
  const listed = !linkPlan || others.some((p) => p.id === linkPlan);

  const choose = (id: string) => {
    if (id === '') {
      const first = (plan?.types ?? ITEM_TYPES)[0]?.id ?? 'task';
      onChange({ linkType: first, linkTypes: undefined, linkPlan: undefined });
      return;
    }
    // The plan at once (Links To says it is loading), then its first card type once its types are read.
    onChange({ linkPlan: id, linkType: field.linkType, linkTypes: field.linkTypes });
    void readPlanTypes(ownerId, id).then((types) => {
      const first = types?.[0]?.id;
      if (first) onChange({ linkType: first, linkTypes: undefined, linkPlan: id });
    });
  };

  const linksTo =
    linkPlan && remote?.state !== 'ok' ? (
      <p
        role="status"
        className="flex h-[34px] items-center rounded-md border border-dashed border-slate-200 px-2 text-[13px] text-slate-600 dark:border-slate-700 dark:text-slate-400"
      >
        {remote?.state === 'failed' ? "Can't read that plan's card types." : 'Loading card types…'}
      </p>
    ) : (
      <LinksToPicker
        value={value}
        {...(linkPlan && remote?.state === 'ok' ? { types: remote.types } : {})}
        onChange={(ids) => {
          const { linkType, linkTypes } = withLinkTypes(field, ids);
          onChange({ linkType, linkTypes, linkPlan });
        }}
      />
    );

  const inPlan =
    canLink || linkPlan ? (
      <Select
        aria-label="In Plan"
        className="w-full"
        selectClassName="text-[13px]"
        value={linkPlan ?? ''}
        disabled={!canLink}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="">This plan</option>
        {linkPlan && !listed ? <option value={linkPlan}>Another plan</option> : null}
        {others.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name || 'Untitled plan'}
          </option>
        ))}
      </Select>
    ) : null;

  if (!labelled)
    return (
      <>
        {inPlan}
        {linksTo}
      </>
    );
  return (
    <>
      {inPlan ? (
        <div className="flex flex-col gap-1">
          <span className={LABEL}>In Plan</span>
          {inPlan}
        </div>
      ) : null}
      <div className="flex flex-col gap-1">
        <span className={LABEL}>Links To</span>
        {linksTo}
      </div>
    </>
  );
}
