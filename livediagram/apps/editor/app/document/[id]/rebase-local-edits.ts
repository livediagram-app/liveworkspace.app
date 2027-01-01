// What was edited here and not saved yet, kept when someone else's work arrives under it: this editor's rules for
// @liveworkspace/workbench/lib/unsaved-edits (docs/specs/012-collaboration/resync-without-reload.md "Fault 2"). Every way
// it arrives goes through these: a tab read again, a peer's whole tab, and each op. Pure.
import {
  COMMENTS_MAX,
  LIVE_ELEMENT_FIELDS,
  RESPONSES_MAX,
  applyElementDelta,
  type Element,
  type ShapeElement,
  type Tab,
} from '@livediagram/document';
import { createUnsavedEdits } from '@liveworkspace/workbench/lib/unsaved-edits';
import {
  mergeById,
  mergeThread,
  mergeVote,
  mergeTicks,
  takeMine,
  takeTheirs,
} from '@liveworkspace/workbench/lib/resync-shared-fields';

// What everyone shares on an element, which travels as deltas or presses and not with an edit of it.
const NOT_OF_ROUND = ['commentThread', 'action', 'actions', 'collabRound', 'qaNotes', 'qaRev'];
const OF_ROUND = LIVE_ELEMENT_FIELDS.filter((f) => !NOT_OF_ROUND.includes(f));
const SHARED = {
  ...Object.fromEntries(OF_ROUND.map((f) => [f, takeMine])),
  commentThread: mergeThread(COMMENTS_MAX),
  action: takeMine,
  actions: mergeById(Infinity),
  responses: mergeById(RESPONSES_MAX, 'participantId'),
  checklistItems: mergeTicks,
  // Written by its endpoint, never here (docs/specs/012-collaboration/qa-board.md).
  qaNotes: takeTheirs,
  qaRev: takeTheirs,
};

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

// Ideas are words beside their ids, two lists that go together: when both sides added some, the ones added here go
// onto the fetched list as their deltas would.
function rebaseIdeas(out: Element, theirs: Element, mine: Element, was: Element): Element {
  if (out.type !== 'shape' || theirs.type !== 'shape') return out;
  const [m, b] = [mine as ShapeElement, was as ShapeElement];
  if (theirs.collabRound !== m.collabRound || m.collabRound !== b.collabRound) return out;
  if (same(m.ideaCards, b.ideaCards) || same(theirs.ideaCards, b.ideaCards)) return out;
  const added = (m.ideaCardIds ?? []).flatMap((id, i) =>
    id && !b.ideaCardIds?.includes(id) ? [{ id, text: m.ideaCards?.[i] ?? '' }] : [],
  );
  const { ideaCards: _cards, ideaCardIds: _ids, ...rest } = out;
  const start: Element = {
    ...rest,
    ...(theirs.ideaCards ? { ideaCards: theirs.ideaCards } : {}),
    ...(theirs.ideaCardIds ? { ideaCardIds: theirs.ideaCardIds } : {}),
  };
  return added.reduce<Element>(
    (el, { id, text }) => applyElementDelta(el, { kind: 'idea', id, text, round: m.collabRound }),
    start,
  );
}

const unsaved = createUnsavedEdits<Tab, Element>({
  live: LIVE_ELEMENT_FIELDS,
  shared: SHARED,
  rounds: { round: 'collabRound', ofRound: OF_ROUND },
  settle: rebaseIdeas,
  // Everyone casts on the tab's vote, so it is merged by voter, not taken whole from one side.
  fields: { vote: (theirs, mine, was) => mergeVote(theirs.vote, mine.vote, was.vote) },
});

/** The fetched tab with the edits made here since the save baseline back on top. */
export const rebaseLocalEdits = unsaved.rebase;
/** A peer's whole-tab op on screen, and any other op, the edits made here and not saved yet kept. */
export const keepUnsavedEdits = unsaved.wholeTab;
export const keepUnsavedAfterOp = unsaved.afterOp;
