// What was edited here and not saved yet, kept when someone else's work arrives under it: this editor's rules for
// @liveworkspace/workbench/lib/unsaved-edits (docs/specs/012-collaboration/resync-without-reload.md "Fault 2"). Every way
// it arrives goes through these: a tab read again, a peer's whole tab, and each op. Pure.
import type { RoomOp } from '@liveknowledge/api-schema';
import type { Side } from '@liveworkspace/workbench/lib/away-edits';
import {
  mergeThread,
  mergeTicks,
  takeMine,
} from '@liveworkspace/workbench/lib/resync-shared-fields';
import { createUnsavedEdits, rebaseRecord } from '@liveworkspace/workbench/lib/unsaved-edits';
import {
  COMMENTS_MAX,
  DRAFT_FLOW,
  LIVE_ELEMENT_FIELDS,
  articlesOf,
  draftOf,
  draftWithBoth,
  pageStepsOf,
  rebaseArticleFlow,
  sameArticleValue,
  savedArticleOf,
  withArticleFlow,
  withPeerPageSteps,
  type Element,
  type Tab,
} from '@liveknowledge/document';

// What everyone shares on an element, which travels as deltas and not with it.
const SHARED = {
  commentThread: mergeThread(COMMENTS_MAX),
  action: takeMine,
  checklistItems: mergeTicks,
};

// The writing of a page, its draft's too. Two people may each make the first change, and so the draft: both wrote over the
// saved page then.
const writingOf = (tab: Tab, bothDrafted = false) => {
  const all = articlesOf(tab);
  const saved = bothDrafted && !Object.hasOwn(all, DRAFT_FLOW) ? savedArticleOf(tab) : undefined;
  return saved ? { ...all, [DRAFT_FLOW]: saved } : all;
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
    articles: (theirs, mine, was, side) => {
      const both = [theirs, mine].every((tab) => Object.hasOwn(articlesOf(tab), DRAFT_FLOW));
      return rebaseRecord(
        writingOf(theirs),
        writingOf(mine),
        writingOf(was, both),
        rebaseArticleFlow,
        side,
      );
    },
    // The draft's record says what each of them added and took off: both people's (editing.md "Edit mode").
    draft: (theirs, mine, was) => draftWithBoth(theirs.draft, mine.draft, was.draft),
  },
  byOp: { article: 'articles' },
  whole: ['draft'],
});

// A tab here without the draft `baseline` has is one before the first change that made it: an undo snapshot, or the screen
// just after that Undo. What someone else wrote in the draft since is theirs, so it goes onto a draft of the saved writing
// (docs/specs/030-knowledgebase/editing.md "Edit mode"). Not after a Save here, which took the draft into the page.
export function withDraftToWriteIn(tab: Tab, baseline: Tab | undefined): Tab {
  if (!baseline || Object.hasOwn(articlesOf(tab), DRAFT_FLOW)) return tab;
  const [saved, savedThen] = [savedArticleOf(tab), savedArticleOf(baseline)];
  if (!draftOf(baseline) || !saved || !sameArticleValue(saved, savedThen)) return tab;
  return { ...withArticleFlow(tab, DRAFT_FLOW, saved), draft: baseline.draft };
}

/** Whether a peer's op changes a page's draft. */
export const changesDraft = (op: RoomOp): boolean =>
  (op.kind === 'article' && 'ops' in op && op.flow === DRAFT_FLOW) ||
  (op.kind === 'tab-meta' && op.patch?.draft !== undefined);

const draftFlowOf = (tab: Tab) => articlesOf(tab)[DRAFT_FLOW];

/** The fetched tab with the edits made here since the save baseline back on top. */
export function rebaseLocalEdits(
  fetched: Tab,
  screen: Tab,
  baseline: Tab | undefined,
  side?: Side,
): Tab {
  const theyWrote =
    baseline &&
    draftFlowOf(fetched) &&
    !sameArticleValue(draftFlowOf(fetched), draftFlowOf(baseline));
  const mine = theyWrote ? withDraftToWriteIn(screen, baseline) : screen;
  return unsaved.rebase(fetched, mine, baseline, side);
}
/** A peer's whole-tab op on screen, and any other op, the edits made here and not saved yet kept. */
export const keepUnsavedEdits = unsaved.wholeTab;
export function keepUnsavedAfterOp(
  prev: Tab[],
  apply: (tabs: Tab[]) => Tab[],
  op: RoomOp,
  savedBefore: readonly Tab[] | undefined,
  side?: Side,
): Tab[] {
  return unsaved.afterOp(draftsToWriteIn(prev, op, savedBefore), apply, op, savedBefore, side);
}

/** `tabs` ready to take `op`: a page whose draft it changes has one (withDraftToWriteIn). */
export function draftsToWriteIn(
  tabs: Tab[],
  op: RoomOp,
  savedBefore: readonly Tab[] | undefined,
): Tab[] {
  if (!savedBefore || !changesDraft(op)) return tabs;
  const at = tabs.findIndex((t) => 'tabId' in op && t.id === op.tabId);
  const tab = tabs[at];
  const ready =
    tab &&
    withDraftToWriteIn(
      tab,
      savedBefore.find((t) => t.id === tab.id),
    );
  return ready === tab ? tabs : tabs.with(at, ready!);
}
