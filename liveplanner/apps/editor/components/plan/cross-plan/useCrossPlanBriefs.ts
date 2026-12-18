'use client';

// The brief store (brief-store.ts) as components read it: what a control or face shows is wanted while it is
// mounted, and it redraws when anything read changes.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  crossPlanLinksOf,
  hasCrossPlanFields,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import {
  briefsOf,
  briefsVersion,
  subscribeBriefs,
  wantBriefs,
  type PlanBriefs,
} from './brief-store';

/** The store's version: a component reading the cache (a Blocked By count) redraws when it changes; always 0 when
 *  not `active` (a plan with no cross-plan field), so it never redraws for another plan's reads. */
export function useBriefsVersion(active = true): number {
  return useSyncExternalStore(subscribeBriefs, active ? briefsVersion : zero, zero);
}
const zero = () => 0;

const copyOf = (read: PlanBriefs, _version: number): PlanBriefs => ({ ...read });

/** `plan`'s briefs, with `ids` wanted while this is mounted. */
export function useCrossPlanBriefs(
  ownerId: string,
  plan: string | undefined,
  ids: readonly string[],
): PlanBriefs | undefined {
  const key = ids.join(',');
  useEffect(
    () => (plan && key ? wantBriefs(ownerId, plan, key.split(',')) : undefined),
    [ownerId, plan, key],
  );
  const version = useBriefsVersion();
  const read = plan ? briefsOf(plan) : undefined;
  // The store's entry is one object changed in place: hand each version out as a copy (the maps are shared), so
  // what the React Compiler kept from an earlier render (a face's text, a chip's card) is worked out again.
  return useMemo(() => (read ? copyOf(read, version) : undefined), [read, version]);
}

/** Every cross-plan card `item` links to, wanted while this is mounted (its face's Blocked By count reads them). */
export function useCrossPlanLinksWanted(
  ownerId: string,
  item: Item,
  type: ItemTypeDef | null,
): void {
  const cross = !!type && hasCrossPlanFields([type]);
  const key = useMemo(
    () =>
      cross
        ? crossPlanLinksOf(item, type)
            .map((l) => `${l.plan} ${l.id}`)
            .sort()
            .join('\n')
        : '',
    [cross, item, type],
  );
  useEffect(() => {
    if (!key) return undefined;
    const byPlan = new Map<string, string[]>();
    for (const line of key.split('\n')) {
      const [plan, id] = line.split(' ') as [string, string];
      byPlan.set(plan, [...(byPlan.get(plan) ?? []), id]);
    }
    const releases = [...byPlan].map(([plan, ids]) => wantBriefs(ownerId, plan, ids));
    return () => releases.forEach((r) => r());
  }, [ownerId, key]);
}
