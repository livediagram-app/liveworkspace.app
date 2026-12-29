// What the pill, the bottom strip's line and the sheet share (docs/specs/040-publishing/blueprints/publish-panel.md):
// the open design's publish status, whether the sheet is open, and the publish running now with its steps. One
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
  designId: string | null;
  who: PublishWho | null;
  status: PublishStatus | null;
  /** Why the status could not be read, or null. */
  loadError: PublishError | null;
  loading: boolean;
  open: boolean;
  run: PublishRun | null;
};

const EMPTY: PublishState = {
  designId: null,
  who: null,
  status: null,
  loadError: null,
  loading: false,
  open: false,
  run: null,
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

/** The design the panel speaks for: a new one starts from nothing. */
export function bindPublishDesign(designId: string | null, who: PublishWho | null) {
  if (designId !== state.designId) {
    state = { ...EMPTY, designId, who };
    for (const l of listeners) l();
    return;
  }
  if (who?.ownerId !== state.who?.ownerId || who?.shareCode !== state.who?.shareCode) set({ who });
}

/** A status the server answered (a door's reply, a refresh). Ignored once another design is open. */
export function acceptStatus(designId: string, status: PublishStatus) {
  if (designId !== state.designId) return;
  set({ status, loadError: null });
}

let loadSeq = 0;

/** Reads the status again. A failure keeps the last status it had and says why. */
export async function refreshPublishStatus(): Promise<void> {
  const { designId, who } = state;
  if (!designId || !who) return;
  const seq = ++loadSeq;
  set({ loading: true });
  try {
    const status = await loadPublishStatus(who, designId);
    if (seq !== loadSeq || designId !== state.designId) return;
    set({ status, loadError: null, loading: false });
  } catch (err) {
    if (seq !== loadSeq || designId !== state.designId) return;
    set({
      loadError: err instanceof PublishRequestError ? err.refusal.error : 'publish_failed',
      loading: false,
    });
  }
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
  set({ open: false, run: state.run && state.run.outcome !== null ? null : state.run });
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

/** Publishes the open design, the run's steps going into the store as they arrive. */
export async function startPublish(name?: string): Promise<void> {
  const { designId, who } = state;
  if (!designId || !who || (state.run && state.run.outcome === null)) return;
  let run: PublishRun = {
    steps: [],
    percent: 2,
    outcome: null,
    failure: null,
    warnings: [],
    startedAt: Date.now(),
  };
  set({ run });
  const last = await publishSite(who, designId, name, (event) => {
    if (designId !== state.designId) return;
    run = runAfter(run, event);
    set({ run });
  });
  if (designId !== state.designId) return;
  if (last.type === 'done') {
    // A publish that went live, as the closed vocabulary words an item sent out (Document·Exported); never a name.
    track('Document', 'Exported', 'Publish');
    set({ status: last.status, loadError: null });
  } else void refreshPublishStatus();
}

/** For the tests: back to nothing. */
export function resetPublishStore() {
  loadSeq += 1;
  state = EMPTY;
  for (const l of listeners) l();
}
