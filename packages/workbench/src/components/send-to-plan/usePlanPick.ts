// Picking a plan, and its board and column (liveworkspace/docs/specs/004-index/send-to-plan.md "The picker"): what Send to
// Plan's picker reads, and a person's Actions setting in livepeople.
import { useEffect, useEffectEvent, useState } from 'react';
import type { AutomationTargetDescription, Item } from '@liveworkspace/index-client';
import { useReturnCount } from '@liveworkspace/explorer/return-to-tab';
import { useSettled } from '../../hooks/ui/useSettled';
import type { indexClient } from '../../lib/index-client';
import type { PlanList } from './SendPlanList';

const PLAN_LIST_LIMIT = 30;
const SEARCH_SETTLE_MS = 250;

export type PlanTarget =
  | { state: 'idle' }
  | { state: 'loading' }
  | {
      state: 'ready';
      boards: NonNullable<AutomationTargetDescription['boards']>;
      people: { name: string }[];
    }
  | { state: 'refused' };

const IDLE: PlanTarget = { state: 'idle' };
const LOADING: PlanTarget = { state: 'loading' };

/** The person's plans, most recent across every app first, or those a search finds. `add` puts one just made first. */
export function usePlanList(
  client: Pick<typeof indexClient, 'listItems'>,
  query: string,
): { listed: PlanList; add: (item: Item) => void } {
  const settledQuery = useSettled(query.trim(), SEARCH_SETTLE_MS);
  const [plansFor, setPlansFor] = useState<{ key: string; list: PlanList } | null>(null);
  const [extraPlans, setExtraPlans] = useState<Item[]>([]);
  // Read again on each return to the page (one renamed in
  // another tab), the rows held kept meanwhile (Work Tracker 1460).
  const returns = useReturnCount();
  useEffect(() => {
    const abort = new AbortController();
    client
      .listItems(
        {
          app: 'liveplanner',
          view: 'recent',
          limit: PLAN_LIST_LIMIT,
          ...(settledQuery ? { q: settledQuery } : {}),
        },
        { signal: abort.signal },
      )
      .then((page) =>
        setPlansFor({ key: settledQuery, list: { state: 'ready', items: page.items } }),
      )
      .catch(() => {
        if (abort.signal.aborted) return;
        setPlansFor((had) =>
          had?.key === settledQuery && had.list.state === 'ready'
            ? had
            : { key: settledQuery, list: { state: 'failed' } },
        );
      });
    return () => abort.abort();
  }, [client, settledQuery, returns]);
  const listed: PlanList =
    plansFor?.key !== settledQuery
      ? { state: 'loading' }
      : plansFor.list.state === 'ready' && !settledQuery
        ? {
            state: 'ready',
            items: [
              ...extraPlans,
              ...plansFor.list.items.filter((i) => !extraPlans.some((e) => e.id === i.id)),
            ],
          }
        : plansFor.list;
  return { listed, add: (item) => setExtraPlans((was) => [item, ...was]) };
}

/** A plan's boards, columns and people, through liveplanner's own door with the person's grant. */
export function usePlanTarget(
  client: Pick<typeof indexClient, 'automationTarget'>,
  planId: string | null,
  onArrive: (description: AutomationTargetDescription) => void,
): PlanTarget {
  // The last plan's as they came; any other plan's are on their way.
  const [loaded, setLoaded] = useState<{ planId: string; target: PlanTarget } | null>(null);
  const arrived = useEffectEvent(onArrive);
  useEffect(() => {
    if (!planId) return;
    const abort = new AbortController();
    client
      .automationTarget(planId, { signal: abort.signal })
      .then((d) => {
        setLoaded({
          planId,
          target: { state: 'ready', boards: d.boards ?? [], people: d.people ?? [] },
        });
        arrived(d);
      })
      .catch(() => {
        if (!abort.signal.aborted) setLoaded({ planId, target: { state: 'refused' } });
      });
    return () => abort.abort();
  }, [client, planId]);
  return !planId ? IDLE : loaded?.planId === planId ? loaded.target : LOADING;
}
