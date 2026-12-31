'use client';

// A catch up's whole state (docs/specs/026-plan/catch-up.md; blueprint catch-up.md C4): the read since a time, the
// threads' comments the editor already holds, the cards and the boards' order, grouped by catchUpOf. The badge and
// the tool both read it, so they count alike.

import { useMemo } from 'react';
import {
  boardSetupsOfTab,
  catchUpColumnOrder,
  catchUpOf,
  type CatchUp,
  type CatchUpComment,
} from '@liveplanner/items';
import type { CardThread } from '@liveplanner/project';
import type { Tab } from '@liveplanner/project';
import type { PlanContextValue } from '@/components/plan/PlanContext';
import { useCatchUpRead } from './catch-up-store';

export type CatchUpState =
  | { status: 'idle' | 'loading' | 'offline' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; catchUp: CatchUp; truncated: boolean };

const NO_TABS: readonly Tab[] = [];

/** The comments others wrote since `since` on this plan's cards: each once, on the first of this plan's cards its
 *  thread is on. The reader's own (their owner id on it, which the api keeps for its author alone) are left out. */
export function catchUpComments(
  threads: ReadonlyMap<string, CardThread> | undefined,
  planId: string,
  ownerId: string,
  since: number,
): CatchUpComment[] {
  const out: CatchUpComment[] = [];
  if (!threads) return out;
  for (const thread of threads.values()) {
    const card = thread.cards.find((c) => c.projectId === planId);
    if (!card) continue;
    for (const c of thread.comments) {
      if (c.createdAt < since || (ownerId && c.authorId === ownerId)) continue;
      out.push({
        itemId: card.itemId,
        at: c.createdAt,
        by: { name: c.authorName, color: c.authorColor },
      });
    }
  }
  return out;
}

export function useCatchUp({
  plan,
  tabs,
  threads,
  since,
  now,
}: {
  plan: PlanContextValue | undefined;
  tabs: readonly Tab[] | undefined;
  threads: ReadonlyMap<string, CardThread> | undefined;
  since: number | null;
  now: number;
}): CatchUpState {
  const scope = plan?.itemsScope ?? null;
  const read = useCatchUpRead(scope, since);
  const all = tabs ?? NO_TABS;
  const order = useMemo(
    () => catchUpColumnOrder(all.flatMap((t) => boardSetupsOfTab(t.elements).map((b) => b.setup))),
    [all],
  );
  const planId = scope?.projectId ?? '';
  const ownerId = plan?.ownerId ?? '';
  const comments = useMemo(
    () => (since === null ? [] : catchUpComments(threads, planId, ownerId, since)),
    [threads, planId, ownerId, since],
  );
  const items = plan?.items;
  const entries = read.status === 'ready' ? read.entries : null;
  const catchUp = useMemo(
    () =>
      entries && items && since !== null
        ? catchUpOf({ entries, comments, items, order, since, now })
        : null,
    [entries, comments, items, order, since, now],
  );
  if (!plan || !scope) return { status: 'idle' };
  if (read.status === 'offline') return { status: 'offline' };
  if (read.status === 'error') return { status: 'error', retry: read.retry };
  if (read.status !== 'ready' || !catchUp || plan.status === 'loading')
    return { status: since === null ? 'idle' : 'loading' };
  return { status: 'ready', catchUp, truncated: read.truncated };
}
