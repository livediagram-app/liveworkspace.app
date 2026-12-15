// Every page on the canvas while the GIF panel is open (docs/specs/020-import-export/blueprints/animated-gif-export.md
// "The hook"): a stacked tab draws only its page in front, and a GIF is drawn from the canvas's own rendering, so the
// panel holds this while it is open and the canvas sets the tab's pages side by side behind the dialog. Released, the
// stack comes back. Nothing is stored.
import { useSyncExternalStore } from 'react';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';

// How long the estimate and the make wait for the chosen pages to be drawn before a missing one is page-missing.
export const GIF_PAGES_SHOWN_WAIT_MS = 2000;

const WAIT_STEP_MS = 16;

let holders = 0;
const listeners = new Set<() => void>();
const notify = () => {
  for (const listener of listeners) listener();
};

/** Show every page until the returned release is called (once; a second call does nothing). */
export function holdEveryPageShown(): () => void {
  holders += 1;
  if (holders === 1) notify();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders === 0) notify();
  };
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const shown = () => holders > 0;

/** Whether the canvas shows every page now. */
export function useEveryPageShown(): boolean {
  return useSyncExternalStore(subscribe, shown, () => false);
}

/** The view with every page drawn: a stack's view without its page in front (the row's places hold, so the page in
 *  front does not move). Any other view as it is. */
export function everyPageView(view: PagesModeView): PagesModeView {
  if (!view.cardStage) return view;
  const { cardStage: _stack, ...rest } = view;
  return rest;
}

/** Resolves once every page in `ids` has its node on the canvas, or after `timeoutMs`, checking every
 *  WAIT_STEP_MS (a timer, not an animation frame, so a hidden tab still finishes). It never rejects: a page still missing then fails its snapshot as page-missing. */
export function whenPagesShown(
  ids: readonly string[],
  {
    timeoutMs = GIF_PAGES_SHOWN_WAIT_MS,
    doc = document,
  }: { timeoutMs?: number; doc?: Document } = {},
): Promise<void> {
  const allShown = () =>
    ids.every((id) => !!doc.querySelector(`[data-canvas-root] [data-page-id="${CSS.escape(id)}"]`));
  if (allShown()) return Promise.resolve();
  const until = Date.now() + timeoutMs;
  return new Promise((resolve) => {
    const check = () => {
      if (allShown() || Date.now() >= until) resolve();
      else setTimeout(check, WAIT_STEP_MS);
    };
    setTimeout(check, WAIT_STEP_MS);
  });
}
