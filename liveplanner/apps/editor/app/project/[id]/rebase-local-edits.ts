// What was edited here and not saved yet, kept when someone else's work arrives under it: this editor's rules for
// @liveworkspace/workbench/lib/unsaved-edits (docs/specs/012-collaboration/resync-without-reload.md "Fault 2"). Every way
// it arrives goes through these: a tab read again, a peer's whole tab, and each op. Pure.
import {
  COMMENTS_MAX,
  LIVE_ELEMENT_FIELDS,
  RESPONSES_MAX,
  applyFormPatch,
  applyPlanBoardPatch,
  formPatch,
  planBoardPatch,
  type Element,
  type Tab,
} from '@liveplanner/project';
import { keepRounds } from '@liveplanner/forms';
import type { PlanBoardSetup } from '@liveplanner/items';
import { createUnsavedEdits } from '@liveworkspace/workbench/lib/unsaved-edits';
import {
  mergeById,
  mergeThread,
  mergeThreads,
  mergeVote,
  takeMine,
  type SharedFieldRule,
} from '@liveworkspace/workbench/lib/resync-shared-fields';

// A board set up on both sides takes what changed here as its delta would: column by column, not whole.
const mergeBoard: SharedFieldRule<unknown> = (theirs, mine, base) => {
  if (!theirs || !mine || !base) return mine;
  const patch = planBoardPatch(base as PlanBoardSetup, mine as PlanBoardSetup);
  return patch ? applyPlanBoardPatch(theirs as PlanBoardSetup, patch) : theirs;
};

// What everyone shares on an element, which travels as deltas or presses and not with an edit of it.
const OF_ROUND = ['responses', 'pickerResult', 'pickerDrawn', 'pickerRolledAt'];
const SHARED = {
  ...Object.fromEntries(LIVE_ELEMENT_FIELDS.map((f) => [f, takeMine])),
  commentThread: mergeThread(COMMENTS_MAX),
  cellComments: mergeThreads(COMMENTS_MAX),
  actions: mergeById(Infinity),
  responses: mergeById(RESPONSES_MAX, 'participantId'),
  planBoard: mergeBoard,
};
const unsaved = createUnsavedEdits<Tab, Element>({
  live: LIVE_ELEMENT_FIELDS,
  shared: SHARED,
  rounds: { round: 'collabRound', ofRound: OF_ROUND },
  fields: {
    // Everyone casts on the tab's vote, so it is merged by voter, not taken whole from one side.
    vote: (theirs, mine, was) => mergeVote(theirs.vote, mine.vote, was.vote),
    // A form takes what changed here, field by field, and its rounds are the server's: an edit made here before one
    // started is put on top of it.
    form: (theirs, mine, was) => {
      if (!mine.form || !theirs.form) return mine.form;
      const patch = formPatch(was.form, mine.form);
      return keepRounds(theirs.form, (patch && applyFormPatch(theirs.form, patch)) ?? mine.form);
    },
  },
});

/** The fetched tab with the edits made here since the save baseline back on top. */
export const rebaseLocalEdits = unsaved.rebase;
/** A peer's whole-tab op on screen, and any other op, the edits made here and not saved yet kept. */
export const keepUnsavedEdits = unsaved.wholeTab;
export const keepUnsavedAfterOp = unsaved.afterOp;

/** An undo or redo snapshot with a tab read back in a resync: as rebaseLocalEdits, but a form takes what others changed in
 *  it as if their ops had arrived (docs/specs/012-collaboration/collab-race-hardening.md "A form's changes travel with
 *  what changed"), so an undo never puts this snapshot's older copy over theirs. */
export function rebaseSnapshot(fetched: Tab, snapshot: Tab, baseline: Tab | undefined): Tab {
  const out = rebaseLocalEdits(fetched, snapshot, baseline);
  if (!fetched.form || !snapshot.form) return out;
  const theirs = formPatch(baseline?.form, fetched.form);
  const form = theirs && applyFormPatch(snapshot.form, theirs);
  return form ? { ...out, form: keepRounds(fetched.form, form) } : out;
}
