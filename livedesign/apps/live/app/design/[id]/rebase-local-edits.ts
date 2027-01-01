// What was edited here and not saved yet, kept when someone else's work arrives under it: this editor's rules for
// @liveworkspace/workbench/lib/unsaved-edits (docs/specs/012-collaboration/resync-without-reload.md "Fault 2"). Every way
// it arrives goes through these: a tab read again, a peer's whole tab, and each op. Pure.
import {
  mergeById,
  mergeThread,
  mergeTicks,
  takeMine,
} from '@liveworkspace/workbench/lib/resync-shared-fields';
import {
  byOps,
  createUnsavedEdits,
  rebaseRecord,
} from '@liveworkspace/workbench/lib/unsaved-edits';
import {
  COMMENTS_MAX,
  LIVE_ELEMENT_FIELDS,
  pageStepsOf,
  photosOf,
  withPeerPageSteps,
  type Element,
  type Tab,
} from '@livedesign/design';
import { applyModelOps, diffModel, modelsOf } from '@livedesign/model-engine';
import { applyPhotoOps, diffPhoto } from '@livedesign/photo-engine';

// What everyone shares on an element, which travels as deltas and not with it.
const SHARED = {
  commentThread: mergeThread(COMMENTS_MAX),
  action: takeMine,
  actions: mergeById(Infinity),
  checklistItems: mergeTicks,
};

// A photo layer by layer and a model part by part: the same layer or part both changed is one thing. A photo's preview
// is drawn from its layers, so no person made it.
const photoOf = byOps(diffPhoto, applyPhotoOps, (op) =>
  op.op === 'preview' ? null : op.op === 'put' ? op.layer.id : op.op === 'remove' ? op.id : op.op,
);
const modelOf = byOps(diffModel, applyModelOps, (op) =>
  op.op === 'put' ? op.part.id : op.op === 'remove' ? op.id : op.op,
);

const unsaved = createUnsavedEdits<Tab, Element>({
  live: LIVE_ELEMENT_FIELDS,
  shared: SHARED,
  fields: {
    // By id, so a page added on each side leaves both (collab-race-hardening.md "Pages").
    pages: (theirs, mine, was) =>
      withPeerPageSteps(theirs, pageStepsOf(was, mine), mine.pages) ?? mine.pages,
    photos: (theirs, mine, was, side) =>
      rebaseRecord(photosOf(theirs), photosOf(mine), photosOf(was), photoOf, side),
    models: (theirs, mine, was, side) =>
      rebaseRecord(modelsOf(theirs), modelsOf(mine), modelsOf(was), modelOf, side),
  },
  byOp: { photo: 'photos', model: 'models' },
});

/** The fetched tab with the edits made here since the save baseline back on top. */
export const rebaseLocalEdits = unsaved.rebase;
/** A peer's whole-tab op on screen, and any other op, the edits made here and not saved yet kept. */
export const keepUnsavedEdits = unsaved.wholeTab;
export const keepUnsavedAfterOp = unsaved.afterOp;
