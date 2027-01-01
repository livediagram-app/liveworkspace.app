// What was edited here and not saved yet, kept when someone else's work arrives under it: this editor's rules for
// @liveworkspace/workbench/lib/unsaved-edits (docs/specs/012-collaboration/resync-without-reload.md "Fault 2"). Every way
// it arrives goes through these: a tab read again, a peer's whole tab, and each op. Pure.
import {
  COMMENTS_MAX,
  LIVE_ELEMENT_FIELDS,
  NOTES_MAX,
  arcadeTableWith,
  boardTakes,
  type ArcadeScore,
  type Element,
  type Tab,
  type WhiteboardMark,
} from '@livehuddle/document';
import { createUnsavedEdits } from '@liveworkspace/workbench/lib/unsaved-edits';
import {
  mergeById,
  mergeThread,
  takeMine,
  takeTheirs,
  type SharedFieldRule,
} from '@liveworkspace/workbench/lib/resync-shared-fields';

const byId = mergeById(Infinity);

// A table keeps its best ten and a board its limits, so what was added here lands as its delta would.
const mergeScores: SharedFieldRule<unknown> = (theirs, mine, base) => {
  const all = byId(theirs, mine, base) as ArcadeScore[] | undefined;
  return all?.reduce<ArcadeScore[]>((table, score) => arcadeTableWith(table, score) ?? table, []);
};
const mergeMarks: SharedFieldRule<unknown> = (theirs, mine, base) => {
  const all = byId(theirs, mine, base) as WhiteboardMark[] | undefined;
  const stored = new Set(((theirs ?? []) as WhiteboardMark[]).map((m) => m.id));
  return all?.reduce<WhiteboardMark[]>(
    (marks, mark) => (stored.has(mark.id) || boardTakes(marks, mark) ? [...marks, mark] : marks),
    [],
  );
};

// What everyone shares on an element, which travels as deltas and not with it (mergeIncomingElement's fields). A
// press on a clock here waits in the room's outbox and lands last, so it is what everyone ends on; an act on a game
// the room moved past does not land, so the room's game stands.
const SHARED = {
  commentThread: mergeThread(COMMENTS_MAX),
  action: takeMine,
  actions: byId,
  noticeNotes: mergeById(NOTES_MAX),
  arcadeScores: mergeScores,
  whiteboardMarks: mergeMarks,
  pieceTimer: takeMine,
  piecePlay: takeTheirs,
};
const unsaved = createUnsavedEdits<Tab, Element>({ live: LIVE_ELEMENT_FIELDS, shared: SHARED });

/** The fetched tab with the edits made here since the save baseline back on top. */
export const rebaseLocalEdits = unsaved.rebase;
/** A peer's whole-tab op on screen, and any other op, the edits made here and not saved yet kept. */
export const keepUnsavedEdits = unsaved.wholeTab;
export const keepUnsavedAfterOp = unsaved.afterOp;
