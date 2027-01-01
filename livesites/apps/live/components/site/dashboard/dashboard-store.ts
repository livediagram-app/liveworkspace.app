'use client';
// What the dashboard reads from the server (docs/specs/040-publishing/blueprints/site-dashboard.md "Doors"): the visits, the
// forms' answers and the links that are gone, held once for the sidebar's jump links and the page beside them. Asked for
// as the dashboard opens, again each minute and when the window is come back to, and never before it is opened.
import { useEffect, useSyncExternalStore } from 'react';
import type { PublishError } from '@livesites/api-schema/publish';
import type { DeadLinks, SiteAnswers, SiteVisits } from '@livesites/api-schema/site-visits';
import {
  publishBase,
  publishCall,
  PublishRequestError,
  type PublishWho,
} from '@/components/publish/publish-client';
import { getPublishState, usePublishState } from '@/components/publish/publish-store';

export type DashboardState = {
  siteId: string | null;
  visits: SiteVisits | null;
  /** Why the visits could not be read, or null. */
  visitsError: PublishError | null;
  answers: SiteAnswers | null;
  dead: DeadLinks | null;
  /** All three have been answered or refused since this site's dashboard opened. */
  settled: boolean;
};

const EMPTY: DashboardState = {
  siteId: null,
  visits: null,
  visitsError: null,
  answers: null,
  dead: null,
  settled: false,
};

let state = EMPTY;
let asked = 0;
const listeners = new Set<() => void>();
function set(patch: Partial<DashboardState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function useDashboard<T>(pick: (s: DashboardState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => pick(state),
    () => pick(EMPTY),
  );
}

/** Reads all three again, each on its own: one that fails keeps what it had. */
export async function refreshDashboard(): Promise<void> {
  const { siteId, who } = getPublishState();
  if (!siteId || !who) return;
  if (state.siteId !== siteId) set({ ...EMPTY, siteId });
  const mine = ++asked;
  const url = (door: string) => `${publishBase(siteId)}/${door}`;
  const land = (patch: Partial<DashboardState>) => {
    if (mine === asked && state.siteId === siteId) set(patch);
  };
  await Promise.all([
    publishCall<SiteVisits>(who, url('visits')).then(
      (visits) => land({ visits, visitsError: null }),
      (err: unknown) =>
        land({
          visitsError: err instanceof PublishRequestError ? err.refusal.error : 'publish_failed',
        }),
    ),
    publishCall<SiteAnswers>(who, url('answers')).then(
      (answers) => land({ answers }),
      () => {},
    ),
    publishCall<DeadLinks>(who, url('dead-links')).then(
      (dead) => land({ dead }),
      () => {},
    ),
  ]);
  land({ settled: true });
}

/** This person has seen every answer of a Contact form: gone from the list at once, and back if the server disagrees. */
export async function markAnswersSeen(sectionId: string): Promise<void> {
  const { siteId, who } = getPublishState();
  if (!siteId || !who) return;
  const before = state.answers;
  if (before)
    set({
      answers: {
        forms: before.forms.map((f) => (f.sectionId === sectionId ? { ...f, unseen: 0 } : f)),
      },
    });
  try {
    await sendSeen(who, siteId, sectionId);
  } catch {
    if (state.siteId === siteId) set({ answers: before });
  }
}

const sendSeen = (who: PublishWho, siteId: string, sectionId: string) =>
  publishCall<null>(who, `${publishBase(siteId)}/answers/seen`, {
    method: 'POST',
    body: { sectionId },
  });

export const REFRESH_EVERY_MS = 60_000;

/** Keeps the numbers fresh while the dashboard shows. A guest asks for nothing: the numbers are not theirs to read. */
export function useDashboardReads(): void {
  const siteId = usePublishState((s) => s.siteId);
  const signedIn = usePublishState((s) => s.status?.can.signedIn === true);
  const build = usePublishState((s) => s.status?.liveBuild?.id ?? null);
  useEffect(() => {
    if (!siteId || !signedIn) return;
    const read = () => {
      if (document.visibilityState !== 'hidden') void refreshDashboard();
    };
    read();
    const timer = window.setInterval(read, REFRESH_EVERY_MS);
    document.addEventListener('visibilitychange', read);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', read);
    };
  }, [siteId, signedIn, build]);
}

/** Test seam. */
export function setDashboardForTests(patch: Partial<DashboardState> | null): void {
  asked += 1;
  state = patch ? { ...EMPTY, ...patch } : EMPTY;
  for (const l of listeners) l();
}
