// What was edited here and not saved yet, kept when someone else's work arrives under it: this editor's rules for
// @liveworkspace/workbench/lib/unsaved-edits (docs/specs/012-collaboration/resync-without-reload.md "Fault 2"). Every way
// it arrives goes through these: a tab read again, a peer's whole tab, and each op. Pure.
import { createUnsavedEdits } from '@liveworkspace/workbench/lib/unsaved-edits';
import {
  LIVE_ELEMENT_FIELDS,
  pageStepsOf,
  withPeerPageSteps,
  type Element,
  type Tab,
} from '@livesites/design';
import { siteWithChange } from '@livesites/design/site';

const unsaved = createUnsavedEdits<Tab, Element>({
  live: LIVE_ELEMENT_FIELDS,
  fields: {
    // By id, so a page added on each side leaves both (collab-race-hardening.md "Pages").
    pages: (theirs, mine, was) =>
      withPeerPageSteps(theirs, pageStepsOf(was, mine), mine.pages) ?? mine.pages,
    // A site travels whole: what each changed in it, by page, section and node (undo-with-others.md "Sites").
    site: (theirs, mine, was, { keep, leave }) => {
      if (!theirs.site || !mine.site || !was.site) return mine.site;
      return keep === 'mine'
        ? siteWithChange(theirs.site, was.site, mine.site, () => {})
        : siteWithChange(mine.site, was.site, theirs.site, leave);
    },
  },
  whole: ['site'],
});

/** The fetched tab with the edits made here since the save baseline back on top. */
export const rebaseLocalEdits = unsaved.rebase;
/** A peer's whole-tab op on screen, and any other op, the edits made here and not saved yet kept. */
export const keepUnsavedEdits = unsaved.wholeTab;
export const keepUnsavedAfterOp = unsaved.afterOp;
