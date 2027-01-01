// What the pill, the bottom strip's line and the sheet share (docs/specs/040-publishing/blueprints/publish-panel.md):
// the open site's publish status, whether the sheet is open, and the publish running now with its steps. One
// module-level store, so the three read one truth wherever each is mounted.
import { useSyncExternalStore } from 'react';
import {
  PUBLISH_STEPS,
  type PublishError,
  type PublishEvent,
  type PublishProblem,
  type PublishStatus,
  type PublishStep,
} from '@livesites/api-schema/publish';
import {
  loadPublishStatus,
  PublishRequestError,
  publishSite,
  type PublishWho,
} from './publish-client';
import { STEP_DONE_AT } from './publish-words';
import type { Covered } from '../timed/covered';
import { track } from '@/lib/telemetry';

export type RunStep = { step: PublishStep; detail: string; done: boolean };

export type PublishRun = {
  steps: RunStep[];
  percent: number;
  /** Set once it ends. */
  outcome: null | 'done' | 'failed';
  failure: { error: PublishError; message: string; problems: PublishProblem[] } | null;
  warnings: PublishProblem[];
  startedAt: number;
};

export type PublishState = {
  siteId: string | null;
  who: PublishWho | null;
  /** The session holds an Editor's place (lib/publish-access.ts `publish`); without it the panel is one to read. */
  editor: boolean;
  status: PublishStatus | null;
  /** Why the status could not be read, or null. */
  loadError: PublishError | null;
  loading: boolean;
  open: boolean;
  /** The form a rule is set from, open over the panel's foot (Publish Later, Publish on a Schedule). */
  form: PublishForm | null;
  run: PublishRun | null;
  /** A publish waiting on These Words Are Covered (timed-changes.md): its address, if it claims one, and the parts. */
  covering: { name: string | undefined; parts: readonly Covered[] } | null;
};

export type PublishForm = 'later' | 'schedule';

const EMPTY: PublishState = {
  siteId: null,
  who: null,
  editor: true,
  status: null,
  loadError: null,
  loading: false,
  open: false,
  form: null,
  run: null,
  covering: null,
};

let state: PublishState = EMPTY;
const listeners = new Set<() => void>();

function set(patch: Partial<PublishState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export function getPublishState(): PublishState {
  return state;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function usePublishState<T>(pick: (s: PublishState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => pick(state),
    () => pick(EMPTY),
  );
}

/** The site the panel speaks for, and whether this session may publish it: a new site starts from nothing. */
export function bindPublishSite(siteId: string | null, who: PublishWho | null, editor = true) {
  if (siteId !== state.siteId) {
    state = { ...EMPTY, siteId, who, editor };
    for (const l of listeners) l();
    return;
  }
  if (
    editor !== state.editor ||
    who?.ownerId !== state.who?.ownerId ||
    who?.shareCode !== state.who?.shareCode
  )
    set({ who, editor });
}

/** Refusals that say the session's place on the site has changed: what it was shown no longer holds. */
export const isRoleRefusal = (error: PublishError | null | undefined): boolean =>
  error === 'forbidden' || error === 'not_found';

/** A status the server answered (a door's reply, a refresh). Ignored once another site is open. */
export function acceptStatus(siteId: string, status: PublishStatus) {
  if (siteId !== state.siteId) return;
  set({ status, loadError: null });
}

let loadSeq = 0;

/** Reads the status again. A failure keeps the last status it had and says why, unless the site is no longer this
 *  session's to read. */
export async function refreshPublishStatus(): Promise<void> {
  const { siteId, who } = state;
  if (!siteId || !who) return;
  const seq = ++loadSeq;
  set({ loading: true });
  try {
    const status = await loadPublishStatus(who, siteId);
    if (seq !== loadSeq || siteId !== state.siteId) return;
    set({ status, loadError: null, loading: false });
  } catch (err) {
    if (seq !== loadSeq || siteId !== state.siteId) return;
    const error = err instanceof PublishRequestError ? err.refusal.error : 'publish_failed';
    set({ loadError: error, loading: false, ...(isRoleRefusal(error) ? { status: null } : {}) });
  }
}

/** The room says the status changed (publishing.md "An open editor keeps up"): read again, unless this session's own
 *  publish is running, which ends with a status of its own. A read begun before it never lands over this one. */
export function publishChanged(): void {
  if (state.run && state.run.outcome === null) return;
  void refreshPublishStatus();
}

export function openPublish() {
  if (state.open) return;
  track('UI', 'Opened', 'Publish');
  set({ open: true });
  void refreshPublishStatus();
}

export function closePublish() {
  if (!state.open) return;
  // A finished run's report goes with the sheet; one still running keeps going and shows on reopening.
  set({ open: false, form: null, run: state.run && state.run.outcome !== null ? null : state.run });
}

export function openPublishForm(form: PublishForm | null) {
  if (form) track('UI', 'Opened', form === 'later' ? 'PublishLater' : 'PublishSchedule');
  set({ form });
}

/** Escape in the panel: the form over its foot folds away first. True when it did. */
export function closePublishForm(): boolean {
  if (!state.form) return false;
  set({ form: null });
  return true;
}

export function clearPublishRun() {
  if (state.run && state.run.outcome !== null) set({ run: null });
}

/** The run after one event. Pure, for the tests. */
export function runAfter(run: PublishRun, event: PublishEvent): PublishRun {
  if (event.type === 'step') {
    const at = PUBLISH_STEPS.indexOf(event.step);
    // A step's arrival finishes every one before it.
    const steps = run.steps.map((s) =>
      PUBLISH_STEPS.indexOf(s.step) < at ? { ...s, done: true } : s,
    );
    const existing = steps.find((s) => s.step === event.step);
    const next = existing
      ? steps.map((s) => (s.step === event.step ? { ...s, detail: event.detail || s.detail } : s))
      : [...steps, { step: event.step, detail: event.detail, done: false }];
    const before = at > 0 ? STEP_DONE_AT[PUBLISH_STEPS[at - 1]!] : 0;
    return { ...run, steps: next, percent: Math.max(run.percent, before + 2) };
  }
  if (event.type === 'done') {
    return {
      ...run,
      steps: run.steps.map((s) => ({ ...s, done: true })),
      percent: 100,
      outcome: 'done',
      warnings: event.warnings,
    };
  }
  return {
    ...run,
    outcome: 'failed',
    failure: { error: event.error, message: event.message, problems: event.problems ?? [] },
  };
}

// What the page says under what a rule shows, read as a publish is pressed (components/timed/TimedHost.tsx).
let coveredNow: () => readonly Covered[] = () => [];
export function setCoveredReader(read: () => readonly Covered[]): () => void {
  coveredNow = read;
  return () => {
    if (coveredNow === read) coveredNow = () => [];
  };
}
export const askCovered = (covering: PublishState['covering']): void => set({ covering });

/** Publishes the open site, the run's steps going into the store as they arrive. Words changed under what a rule shows
 *  are asked about first, unless `mine` answers: the parts whose own words show from now on. */
export async function startPublish(name?: string, answer?: { mine: string[] }): Promise<void> {
  const { siteId, who } = state;
  if (!siteId || !who || (state.run && state.run.outcome === null)) return;
  if (!answer) {
    const parts = coveredNow();
    if (parts.length) return set({ covering: { name, parts } });
  }
  let run: PublishRun = {
    steps: [],
    percent: 2,
    outcome: null,
    failure: null,
    warnings: [],
    startedAt: Date.now(),
  };
  set({ run, covering: null });
  const onEvent = (event: PublishEvent) => {
    if (siteId !== state.siteId) return;
    run = runAfter(run, event);
    set({ run });
  };
  const last = await publishSite(who, siteId, name, onEvent, answer?.mine);
  if (siteId !== state.siteId) return;
  if (last.type === 'done') {
    // A publish that went live, as the closed vocabulary words an item sent out (Document·Exported); never a name.
    track('Document', 'Exported', 'Publish');
    // A read begun before it went live is older than this.
    loadSeq += 1;
    set({ status: last.status, loadError: null, loading: false });
  } else void refreshPublishStatus();
}

/** For the tests: back to nothing. */
export function resetPublishStore() {
  loadSeq += 1;
  state = EMPTY;
  for (const l of listeners) l();
}
