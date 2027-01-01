// What was edited here and not saved yet, kept when someone else's work arrives under it: this editor's rules for
// @liveworkspace/workbench/lib/unsaved-edits (docs/specs/012-collaboration/resync-without-reload.md "Fault 2"). Every way
// it arrives goes through these: a tab read again, a peer's whole tab, and each op. Pure.
import {
  mergeThread,
  mergeTicks,
  takeMine,
} from '@liveworkspace/workbench/lib/resync-shared-fields';
import { createUnsavedEdits, rebaseRecord } from '@liveworkspace/workbench/lib/unsaved-edits';
import {
  COMMENTS_MAX,
  LIVE_ELEMENT_FIELDS,
  articlesOf,
  pageStepsOf,
  rebaseArticleFlow,
  withPeerPageSteps,
  type Element,
  type Tab,
} from '@livedocuments/document';

// What everyone shares on an element, which travels as deltas and not with it.
const SHARED = {
  commentThread: mergeThread(COMMENTS_MAX),
  action: takeMine,
  checklistItems: mergeTicks,
};

const unsaved = createUnsavedEdits<Tab, Element>({
  live: LIVE_ELEMENT_FIELDS,
  shared: SHARED,
  fields: {
    // By id, so a page added on each side leaves both (collab-race-hardening.md "Pages").
    pages: (theirs, mine, was) =>
      withPeerPageSteps(theirs, pageStepsOf(was, mine), mine.pages) ?? mine.pages,
    // The writing goes back block by block and a table cell by cell (docs/specs/007-editor/article-pages.md
    // "Collaboration"): taking the whole field dropped the blocks a peer wrote while this editor was away.
    articles: (theirs, mine, was, side) =>
      rebaseRecord(articlesOf(theirs), articlesOf(mine), articlesOf(was), rebaseArticleFlow, side),
  },
  byOp: { article: 'articles' },
});

/** The fetched tab with the edits made here since the save baseline back on top. */
export const rebaseLocalEdits = unsaved.rebase;
/** A peer's whole-tab op on screen, and any other op, the edits made here and not saved yet kept. */
export const keepUnsavedEdits = unsaved.wholeTab;
export const keepUnsavedAfterOp = unsaved.afterOp;
