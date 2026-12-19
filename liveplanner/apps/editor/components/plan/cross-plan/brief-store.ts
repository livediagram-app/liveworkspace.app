// The one cache of other plans' card briefs (docs/specs/026-plan/item-types.md "Card fields across plans" "Live";
// blueprint item-types.md "Cross-plan Card fields"), shared by every card face, panel and Blocked By count on the page.
// What is on screen says which cards it shows (`wantBriefs`, released as it goes); the store reads each plan's new
// ids together, CARD_BRIEFS_IDS_MAX at a time, a tick after they are asked for, and reads every wanted card again each
// CROSS_PLAN_REFRESH_MS while any is wanted and as soon as the window comes back into focus. A plan the reader can't
// open reads `unreadable`; one that could not be reached keeps what it read and tries again on the next round.
import { CARD_BRIEFS_IDS_MAX, type CardBrief, type CardBriefType } from '@liveplanner/api-schema';
import type { ExternalBlocker } from '@liveplanner/items';
import { fetchCardBriefs, type BriefsAnswer } from '../../../lib/api/card-briefs';

export const CROSS_PLAN_REFRESH_MS = 30_000;

export interface PlanBriefs {
  // `loading` until the first answer; `failed` when that could not reach the plan.
  status: 'loading' | 'ok' | 'unreadable' | 'failed';
  name: string;
  types: ReadonlyMap<string, CardBriefType>;
  cards: ReadonlyMap<string, CardBrief>;
  missing: ReadonlySet<string>;
}

type Entry = {
  status: PlanBriefs['status'];
  name: string;
  types: Map<string, CardBriefType>;
  cards: Map<string, CardBrief>;
  missing: Set<string>;
  // Each wanted id, with how many on screen want it.
  wanted: Map<string, number>;
  // Ids wanted but not read yet.
  queued: Set<string>;
};

let owner = '';
const plans = new Map<string, Entry>();
const listeners = new Set<() => void>();
let version = 0;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let refreshTimer: ReturnType<typeof setInterval> | null = null;
let fetcher: (ownerId: string, plan: string, ids: readonly string[]) => Promise<BriefsAnswer> =
  fetchCardBriefs;

const entryOf = (plan: string): Entry => {
  let e = plans.get(plan);
  if (!e) {
    e = {
      status: 'loading',
      name: '',
      types: new Map(),
      cards: new Map(),
      missing: new Set(),
      wanted: new Map(),
      queued: new Set(),
    };
    plans.set(plan, e);
  }
  return e;
};

function changed() {
  version += 1;
  for (const l of listeners) l();
}

async function read(plan: string, ids: readonly string[]) {
  const e = entryOf(plan);
  for (let at = 0; at < ids.length; at += CARD_BRIEFS_IDS_MAX) {
    const page = ids.slice(at, at + CARD_BRIEFS_IDS_MAX);
    const answer = await fetcher(owner, plan, page);
    if (answer.kind === 'unreadable') {
      // Never a card of a plan the reader can't open, even one read before access went.
      e.status = 'unreadable';
      e.cards.clear();
      e.types.clear();
      e.name = '';
      break;
    }
    if (answer.kind === 'failed') {
      if (e.status === 'loading') e.status = 'failed';
      // Asked again on the next round.
      for (const id of page) if (!e.cards.has(id) && !e.missing.has(id)) e.queued.add(id);
      break;
    }
    const { briefs } = answer;
    e.status = 'ok';
    e.name = briefs.plan.name;
    for (const t of briefs.types) e.types.set(t.id, t);
    for (const c of briefs.cards) {
      e.cards.set(c.id, c);
      e.missing.delete(c.id);
    }
    for (const id of briefs.missing) {
      e.cards.delete(id);
      e.missing.add(id);
    }
  }
}

async function flush() {
  flushTimer = null;
  const reads: Promise<void>[] = [];
  for (const [plan, e] of plans) {
    if (!e.queued.size) continue;
    const ids = [...e.queued];
    e.queued.clear();
    reads.push(read(plan, ids));
  }
  if (!reads.length) return;
  await Promise.all(reads);
  changed();
}

const scheduleFlush = () => {
  flushTimer ??= setTimeout(() => void flush(), 0);
};

/** Every wanted card of every plan, read again (the 30 s round and the window's focus). */
export async function refreshBriefs(): Promise<void> {
  for (const e of plans.values()) for (const id of e.wanted.keys()) e.queued.add(id);
  await flush();
}

const onFocus = () => {
  if (document.visibilityState === 'visible') void refreshBriefs();
};

function startRefresh() {
  if (refreshTimer || typeof window === 'undefined') return;
  refreshTimer = setInterval(() => {
    if (document.visibilityState === 'visible') void refreshBriefs();
  }, CROSS_PLAN_REFRESH_MS);
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onFocus);
}

function stopRefreshWhenIdle() {
  for (const e of plans.values()) if (e.wanted.size) return;
  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = null;
  if (typeof window !== 'undefined') {
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onFocus);
  }
}

/** Shows `ids` of `plan` on screen: their briefs are read (now if new) and kept fresh until the release. */
export function wantBriefs(ownerId: string, plan: string, ids: readonly string[]): () => void {
  if (!ids.length) return () => {};
  if (ownerId !== owner) {
    // Another person on this page (a sign-in, a sign-out): nothing read for the last one is shown to them.
    owner = ownerId;
    for (const [p, e] of plans) {
      if (e.wanted.size) for (const id of e.wanted.keys()) e.queued.add(id);
      e.cards.clear();
      e.missing.clear();
      e.status = 'loading';
      if (!e.wanted.size) plans.delete(p);
    }
  }
  const e = entryOf(plan);
  for (const id of ids) {
    e.wanted.set(id, (e.wanted.get(id) ?? 0) + 1);
    if (!e.cards.has(id) && !e.missing.has(id) && e.status !== 'unreadable') e.queued.add(id);
  }
  if (e.queued.size) scheduleFlush();
  startRefresh();
  return () => {
    for (const id of ids) {
      const n = (e.wanted.get(id) ?? 1) - 1;
      if (n > 0) e.wanted.set(id, n);
      else e.wanted.delete(id);
    }
    stopRefreshWhenIdle();
  };
}

/** What is read of `plan`; undefined before anything of it was wanted. */
export function briefsOf(plan: string): PlanBriefs | undefined {
  return plans.get(plan);
}

/** Adds briefs read elsewhere (the picker's search) to the cache, so a card just picked shows at once. */
export function keepBriefs(
  plan: string,
  name: string,
  cards: readonly CardBrief[],
  types: readonly CardBriefType[],
) {
  const e = entryOf(plan);
  if (e.status === 'loading' || e.status === 'failed') e.status = 'ok';
  e.name = name;
  for (const t of types) e.types.set(t.id, t);
  for (const c of cards) {
    e.cards.set(c.id, c);
    e.missing.delete(c.id);
  }
  changed();
}

/** A cross-plan blocker's state as read (item-types.md "Blocked By across plans"): open while its column is not done;
 *  null (ignored) when not read yet, unreadable, missing, archived or in the Trash. */
export const externalBlocker: ExternalBlocker = (plan, id) => {
  const e = plans.get(plan);
  if (!e || e.status === 'unreadable') return null;
  const c = e.cards.get(id);
  if (!c || c.archived || c.trashed) return null;
  return !c.done;
};

export function subscribeBriefs(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const briefsVersion = () => version;

/** Tests: a clean store, reading through `fetch`. */
export function resetBriefStore(fetch: typeof fetcher = fetchCardBriefs) {
  plans.clear();
  owner = '';
  version = 0;
  fetcher = fetch;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
  stopRefreshWhenIdle();
}
