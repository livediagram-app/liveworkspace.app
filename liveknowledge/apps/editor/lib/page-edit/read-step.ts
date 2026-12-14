// The one step a person made while reading (docs/specs/030-knowledgebase/links-and-embeds.md "What a send made"): a
// send's file embedded under its words goes into the page as saved, though the read lens is locked, and is one undo
// step there too. The read lens pauses undo and redo as any lock does (useEditorHistory), so this marks that step:
// while it is the newest step, reading may take it back, and once taken back, put it again. Any other step (an
// edit-mode change, which reading does not show) stays paused. One mark at a time: a newer step moves it on.

type Mark = { tabId: string; depth: number; branch: number };
let mark: Mark | null = null;

/** Marks the step about to be committed on `tabId` while reading: the history's depth and branch before it. */
export function markReadStep(tabId: string, depth: number, branch: number): void {
  // A commit raises both by one (historyCommit).
  mark = { tabId, depth: depth + 1, branch: branch + 1 };
}

/** Whether reading may undo now: the newest step on the tab is the one made while reading. */
export function readStepUndoable(tabId: string, depth: number, branch: number): boolean {
  return mark !== null && mark.tabId === tabId && mark.depth === depth && mark.branch === branch;
}

/** Whether reading may redo now: the step just undone is the one made while reading (an undo keeps the branch). */
export function readStepRedoable(tabId: string, depth: number, branch: number): boolean {
  return (
    mark !== null && mark.tabId === tabId && mark.depth === depth + 1 && mark.branch === branch
  );
}

/** Forgets the mark (tests). */
export function clearReadStep(): void {
  mark = null;
}
