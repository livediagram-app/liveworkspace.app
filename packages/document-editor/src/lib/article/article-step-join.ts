// A commit of the writing that belongs to the step before it (each product's docs/specs/007-editor/article-pages.md
// "Holding a paragraph"): a cut of words and a drawing writes at once, all but the block whose hold the room has not
// answered, and what was held back follows with the answer. That is still the one cut, so it joins the cut's undo step
// rather than making a second. It joins only while that step is the newest: another edit of this person's, an undo or a
// redo since, and it is a step of its own.
import type { RefObject } from 'react';
import { undoBurstEpoch } from '@liveworkspace/workbench/lib/undo-bursts';

export type StepJoin = {
  /** The writing's commit was just made: it is the newest step. */
  made: () => void;
  /** Whether a commit joins that step, counted then as an edit of this person's all the same. */
  takes: () => boolean;
};

/** `edits` counts this person's own edits (each commit raises it; a tick or a collaborator's change does not). */
export function createStepJoin(edits: RefObject<number>): StepJoin {
  let step: { edit: number; epoch: number } | null = null;
  const made = () => {
    step = { edit: edits.current, epoch: undoBurstEpoch() };
  };
  return {
    made,
    takes: () => {
      if (!step || step.edit !== edits.current || step.epoch !== undoBurstEpoch()) return false;
      edits.current += 1;
      made();
      return true;
    },
  };
}
