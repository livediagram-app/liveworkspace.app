'use client';

import { useEffect, useEffectEvent } from 'react';
import { onEditLeft } from '../../lib/away-edits';
import { createListeners } from '../../lib/listeners';

// Why an undo or redo left something as it was (liveworkspace/docs/specs/011-workbench/undo-with-others.md "Saying
// why"): said once per press. The history knows it, several layers below the editor's toast, so the two meet here.

export const UNDO_LEFT_NOTICE = 'Someone else has changed this since, so their change stays.';

const steps = createListeners();

/** For an editor's history hook: tells of the step that set `leftAsIs` (remote-op-log.ts), once it is on screen. */
export function useUndoLeftSignal(leftAsIs: object | undefined): void {
  useEffect(() => {
    if (leftAsIs) steps.notify();
  }, [leftAsIs]);
}

/** For the editor beside its undo and redo: says it, as it does of an edit made here that gave way to someone else's as it
 *  arrived (away-edits.ts). */
export function useUndoLeftNotice(toastInfo: (message: string) => void): void {
  const say = useEffectEvent(() => toastInfo(UNDO_LEFT_NOTICE));
  useEffect(() => steps.subscribe(() => say()), []);
  useEffect(() => onEditLeft(() => say()), []);
}
